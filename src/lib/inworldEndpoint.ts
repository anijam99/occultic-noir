const INWORLD_TTS_STREAM_URL = 'https://api.inworld.ai/tts/v1/voice:stream';
const INWORLD_VOICES_URL = 'https://api.inworld.ai/voices/v1/voices';
const TTS_CONFIG = {
  model_id: 'inworld-tts-2', voice_id: 'Conrad',
  audio_config: { audio_encoding: 'MP3', speaking_rate: 1 },
  delivery_mode: 'BALANCED', language: 'AUTO',
} as const;
/** Used once when the requested voice errors upstream. */
export const FALLBACK_VOICE_ID = 'Edward';
const MAX_TEXT_CHARS = 1000;
const VOICE_ID_PATTERN = /^[A-Za-z0-9_\-]{1,64}$/;
/** The gender each character's voice should have, so a missing voice is swapped for a matching one. */
export const VOICE_GENDER: Record<string, 'male' | 'female'> = { Conrad: 'male', Hades: 'male', Edward: 'male', Dennis: 'male', Alex: 'male', Ashley: 'female', Morgana: 'female', Olivia: 'female' };
/** Bump to regenerate every cached line (e.g. after changing the TTS model or config). */
const CACHE_VERSION = 'v1';

function jsonError(status: number, message: string) {
  return Response.json({ error: { message } }, { status, headers: { 'Cache-Control': 'no-store' } });
}

type VoiceInfo = { id: string; gender: string };
let voiceList: { at: number; list: Promise<VoiceInfo[] | null> } | undefined;
/** Inworld's built-in English voices, fetched once per hour per server instance. Null if the list is unavailable. */
function systemVoices(apiKey: string): Promise<VoiceInfo[] | null> {
  if (voiceList && Date.now() - voiceList.at < 3_600_000) return voiceList.list;
  const url = `${INWORLD_VOICES_URL}?${new URLSearchParams({ filter: 'source = "SYSTEM" AND lang_code = "en"', pageSize: '200' })}`;
  const list = fetch(url, { headers: { Authorization: `Basic ${apiKey}` } })
    .then(r => r.ok ? r.json() as Promise<{ voices?: { voiceId?: string; name?: string; gender?: string }[] }> : null)
    .then(d => d?.voices?.map(v => ({ id: String(v.voiceId ?? v.name ?? '').split('/').pop() ?? '', gender: String(v.gender ?? '').toLowerCase() })).filter(v => v.id) ?? null)
    .catch(() => null);
  voiceList = { at: Date.now(), list };
  return list;
}
/** Keep the requested voice if Inworld has it; otherwise pick a built-in voice of the same gender (stable per request). */
export function pickVoice(requested: string, available: VoiceInfo[] | null): string {
  if (!available?.length || available.some(v => v.id === requested)) return requested;
  const gender = VOICE_GENDER[requested];
  const same = available.filter(v => !gender || v.gender === gender);
  const pool = same.length ? same : available;
  let hash = 0; for (const ch of requested) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return pool[hash % pool.length]!.id;
}

async function cacheKey(voice: string, text: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${CACHE_VERSION}|${voice}|${text}`));
  const hex = [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
  return new Request(`https://tts-cache.occultic-noir.internal/${hex}`);
}
/** Shared edge cache (Cloudflare Workers' Cache API). Missing in local dev, where every call goes to Inworld. */
function edgeCache(): Cache | null {
  const c = (globalThis as { caches?: CacheStorage & { default?: Cache } }).caches;
  return c?.default ?? null;
}

export async function handleInworldTts(req: Request, apiKey: string | undefined) {
  if (req.method !== 'POST') return jsonError(405, 'Use POST.');
  // This public single-player endpoint accepts only same-origin browser calls.
  const origin = req.headers.get('Origin');
  if (req.headers.get('X-Crane-Speech') !== '1' || (origin && origin !== new URL(req.url).origin) || req.headers.get('Sec-Fetch-Site') === 'cross-site') return jsonError(403, 'Speech requests must come from the game.');
  let body: { text?: unknown; voiceId?: unknown };
  try { body = await req.json(); if (!body || typeof body !== 'object') return jsonError(400, 'Body must be JSON: { text, voiceId? }.'); } catch { return jsonError(400, 'Body must be JSON: { text, voiceId? }.'); }
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) return jsonError(400, '`text` is required.');
  if (text.length > MAX_TEXT_CHARS) return jsonError(413, '`text` is limited to 1000 characters.');
  let voiceId: string = TTS_CONFIG.voice_id;
  if (body.voiceId !== undefined) {
    if (typeof body.voiceId !== 'string' || !VOICE_ID_PATTERN.test(body.voiceId)) return jsonError(400, '`voiceId` must be letters, digits, _ or -.');
    voiceId = body.voiceId;
  }

  // Every player hears the same scripted lines: serve them from the shared cache before spending Inworld credits.
  const cache = edgeCache();
  const key = cache ? await cacheKey(voiceId, text).catch(() => null) : null;
  if (cache && key) {
    const hit = await cache.match(key).catch(() => undefined);
    if (hit?.body) return new Response(hit.body, { status: 200, headers: { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store', 'X-TTS-Cache': 'hit' } });
  }
  if (!apiKey) return jsonError(503, 'TTS is not configured on the server.');

  const voice = pickVoice(voiceId, await systemVoices(apiKey));
  const call = (v: string) => fetch(INWORLD_TTS_STREAM_URL, {
    method: 'POST', headers: { Authorization: `Basic ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...TTS_CONFIG, text, voice_id: v }), signal: req.signal,
  });
  const attempt = async (v: string) => { try { return await call(v); } catch { return undefined; } };
  let upstream = await attempt(voice);
  // One short retry for brief overloads (429 rate limits, 5xx), then the fallback voice.
  if (upstream && (upstream.status === 429 || upstream.status >= 500) && !req.signal.aborted) {
    await upstream.body?.cancel(); await new Promise(r => setTimeout(r, 600)); upstream = await attempt(voice);
  }
  const hardFail = (s?: number) => s === 401 || s === 402 || s === 403 || s === 429;
  if ((!upstream || !upstream.ok || !upstream.body) && voice !== FALLBACK_VOICE_ID && !hardFail(upstream?.status) && !req.signal.aborted) {
    await upstream?.body?.cancel();
    upstream = await attempt(FALLBACK_VOICE_ID);
  }
  if (!upstream) return jsonError(502, 'Could not reach Inworld TTS.');
  if (!upstream.ok || !upstream.body) {
    // Never expose provider response bodies: they can contain credential details.
    await upstream.body?.cancel();
    const status = upstream.status;
    // 402/429/401/403 mean credits, quota or key: the browser switches to its backup voice.
    return jsonError(status === 401 || status === 403 ? 502 : status, status === 401 || status === 403 ? "Inworld rejected the server's API key." : status === 402 ? 'Inworld TTS is out of credits.' : `Inworld TTS error ${status}.`);
  }
  if (!cache || !key) return new Response(upstream.body, { status: 200, headers: { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store' } });
  // Stream to the player while a copy is stored; only complete, error-free lines are cached.
  const [toPlayer, toCache] = upstream.body.tee();
  void new Response(toCache).text().then(ndjson => {
    if (!ndjson.includes('audioContent') || /"error"\s*:/.test(ndjson)) return;
    return cache.put(key, new Response(ndjson, { headers: { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'public, max-age=31536000' } }));
  }).catch(() => {});
  return new Response(toPlayer, { status: 200, headers: { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store', 'X-TTS-Cache': 'miss' } });
}
