import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { buildMessages, callMood, interrogationState, confirmationAllowed, fallbackLine, scriptedAnswerDetail, guardReply, splitReply, memoryNote, MAX_AUDIO_SECONDS, MAX_QUESTION_CHARS, RateLimiter, type TalkContext } from '@/game/craneBrain';
import { clues, objects, type ClueId, type SuspectId } from '@/game/story';
import { CHARACTERS } from '@/game/characters';

export const STT_URL = 'https://api.inworld.ai/stt/v1/transcribe';
export const LLM_URL = 'https://api.inworld.ai/v1/chat/completions';
export const STT_MODEL = 'inworld/inworld-stt-1';
/** First model that works on the plan wins; the rest are fallbacks. */
export const LLM_MODELS = ['openai/gpt-4o-mini', 'mistral/mistral-small-latest'] as const;
/** Claude is the backup when Inworld's Router has no key, no credit or fails (ANTHROPIC_API_KEY): the cheapest, fastest
 * current model, thinking off, low effort, because replies are two spoken sentences. Scripted replies come last. */
export const CLAUDE_MODEL = 'claude-haiku-5-5';

async function completeWithClaude(key: string, messages: ReturnType<typeof buildMessages>, signal: AbortSignal): Promise<{ text: string; model: string }> {
  const client = new Anthropic({ apiKey: key, timeout: 20_000, maxRetries: 1 });
  const system = messages.filter(m => m.role === 'system').map(m => m.content).join('\n\n');
  const turns: Anthropic.MessageParam[] = messages.filter(m => m.role !== 'system').map(m => ({ role: m.role as 'user' | 'assistant', content: m.content }));
  // The API needs the conversation to open with the user; keep an opening greeting from the character as context.
  if (turns[0]?.role === 'assistant') turns.unshift({ role: 'user', content: '(The conversation so far.)' });
  try {
    const res = await client.messages.create({
      model: CLAUDE_MODEL, max_tokens: 400, system, messages: turns,
      thinking: { type: 'disabled' }, output_config: { effort: 'low' },
    }, { signal });
    if (res.stop_reason === 'refusal') throw new Error('claude refusal');
    const text = res.content.map(b => (b.type === 'text' ? b.text : '')).join('').trim();
    if (!text) throw new Error('claude empty');
    return { text, model: res.model };
  } catch (e) {
    if (signal.aborted) throw e;
    if (e instanceof Anthropic.APIError) throw new Error(`claude ${e.status ?? 'network'}`);
    throw e instanceof Error ? e : new Error('claude failed');
  }
}
// 16 kHz mono 16-bit WAV: 32 kB/s → 20 s ≈ 640 kB, ≈ 860 k base64 chars.
const MAX_AUDIO_B64 = Math.ceil((MAX_AUDIO_SECONDS * 32_000 + 44) * 4 / 3) + 16;

const Body = z.object({
  audio: z.string().max(MAX_AUDIO_B64).regex(/^[A-Za-z0-9+/=]*$/).optional(),
  /** Typed instead of spoken: skips speech recognition. */
  text: z.string().max(MAX_QUESTION_CHARS).optional(),
  /** Per-object memory: object id → what was said about it so far. */
  notes: z.record(z.string().max(40), z.string().max(200)).default({}),
  /** 'accuse' (a spoken name) and 'spell' (the counter-verse) are only transcribed; nobody answers. */
  purpose: z.enum(['talk', 'accuse', 'spell', 'dial']).default('talk'),
  /** Who is listening: Elias (the ghost), or the person on the telephone. */
  character: z.enum(['elias', 'odessa', 'samuel', 'lucien']).default('elias'),
  calls: z.array(z.enum(['odessa', 'samuel', 'lucien'])).max(3).default([]),
  focusId: z.string().max(40).nullable().optional(),
  room: z.string().max(40).default('THE APARTMENT'),
  objective: z.string().max(200).default(''),
  clues: z.array(z.string().max(30)).max(20).default([]),
  discussed: z.array(z.string().max(40)).max(60).default([]),
  history: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(500) })).max(12).default([]),
  /** Game progress for the scripted answers used when the LLM is unavailable. */
  studyOpen: z.boolean().default(false),
  spellKnown: z.boolean().default(false),
  inspected: z.array(z.string().max(40)).max(60).default([]),
  tone: z.enum(['whisper', 'calm', 'loud']).optional(),
});

// Best-effort per-session limits; isolates are short-lived, so the client also throttles.
/** Live questions one browser session may ask (each is one STT + one LLM call); CRANE_SESSION_MAX overrides it. */
export const SESSION_MAX = Number(globalThis.process?.env?.['CRANE_SESSION_MAX']) || 150;
const limiters = new Map<string, RateLimiter>();
function limiterFor(session: string) {
  let l = limiters.get(session);
  if (!l) { if (limiters.size > 500) limiters.clear(); l = new RateLimiter(8, 60_000, SESSION_MAX); limiters.set(session, l); }
  return l;
}

const json = (status: number, body: unknown) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/** Reads the WAV header so the STT config always matches the bytes we forward. */
export function wavInfo(b64: string): { bytes: number; rate: number; channels: number; bits: number; seconds: number } | null {
  let head: string; try { head = atob(b64.slice(0, 64)); } catch { return null; }
  if (head.slice(0, 4) !== 'RIFF' || head.slice(8, 12) !== 'WAVE') return null;
  const u32 = (o: number) => (head.charCodeAt(o) | head.charCodeAt(o + 1) << 8 | head.charCodeAt(o + 2) << 16 | head.charCodeAt(o + 3) << 24) >>> 0;
  const u16 = (o: number) => head.charCodeAt(o) | head.charCodeAt(o + 1) << 8;
  const bytes = Math.floor(b64.length * 3 / 4) - (b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0);
  const rate = u32(24), channels = u16(22), bits = u16(34);
  if (!rate || !channels || !bits) return null;
  return { bytes, rate, channels, bits, seconds: Math.max(0, bytes - 44) / (rate * channels * bits / 8) };
}

async function transcribe(apiKey: string, audio: string, signal: AbortSignal): Promise<{ transcript: string; status: number }> {
  const info = wavInfo(audio);
  const res = await fetch(STT_URL, {
    method: 'POST', signal,
    headers: { Authorization: `Basic ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ transcribeConfig: { modelId: STT_MODEL, audioEncoding: 'LINEAR16', language: 'en-US', sampleRateHertz: info?.rate ?? 16000, numberOfChannels: info?.channels ?? 1 }, audioData: { content: audio } }),
  });
  if (!res.ok) {
    const detail = (await res.text().catch(() => '')).slice(0, 200);
    console.warn('[crane-talk] stt failed', { status: res.status, bytes: info?.bytes, seconds: info?.seconds, rate: info?.rate, detail });
    throw Object.assign(new Error(`stt ${res.status}`), { status: res.status, detail });
  }
  const data = await res.json() as { transcription?: { transcript?: string } };
  const transcript = (data.transcription?.transcript ?? '').trim();
  console.info('[crane-talk] stt ok', { status: res.status, bytes: info?.bytes, seconds: info?.seconds && Math.round(info.seconds * 100) / 100, rate: info?.rate, transcriptLength: transcript.length });
  return { transcript, status: res.status };
}

/** No key, no credit or no access: skip Inworld's LLM for 5 minutes so the fallback adds no delay to every turn. */
const INWORLD_HARD_FAIL = [401, 402, 403];
const INWORLD_SKIP_MS = 5 * 60_000;
let inworldLlmDownUntil = 0;
/** Tests only. */
export const resetInworldSkip = () => { inworldLlmDownUntil = 0; };
async function complete(apiKey: string | undefined, messages: ReturnType<typeof buildMessages>, signal: AbortSignal, claudeKey?: string): Promise<{ text: string; model: string; route: 'claude' | 'inworld-router' }> {
  let last = 'llm unavailable';
  // Inworld's Router first; Claude only when Inworld has no key, no credit or fails; then the scripted replies.
  if (apiKey && Date.now() >= inworldLlmDownUntil) for (const model of LLM_MODELS) {
    try {
      const res = await fetch(LLM_URL, {
        method: 'POST', signal,
        headers: { Authorization: `Basic ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, messages, max_tokens: 150, temperature: 0.7 }),
      });
      if (!res.ok) { await res.body?.cancel(); last = `llm ${res.status}`; if (INWORLD_HARD_FAIL.includes(res.status)) { inworldLlmDownUntil = Date.now() + INWORLD_SKIP_MS; break; } continue; }
      const data = await res.json() as { choices?: { message?: { content?: string } }[] };
      const text = data.choices?.[0]?.message?.content?.trim();
      if (text) return { text, model, route: 'inworld-router' };
      last = 'llm empty';
    } catch (e) { if (signal.aborted) throw e; last = 'llm network'; }
  }
  if (claudeKey) {
    try { return { ...(await completeWithClaude(claudeKey, messages, signal)), route: 'claude' }; }
    catch (e) { if (signal.aborted) throw e; last = (e as Error).message.slice(0, 40); }
  }
  throw new Error(last);
}

export async function handleCraneTalk(req: Request, apiKey: string | undefined, claudeKey?: string) {
  if (req.method !== 'POST') return json(405, { error: 'Use POST.' });
  const origin = req.headers.get('Origin');
  if (req.headers.get('X-Crane-Speech') !== '1' || (origin && origin !== new URL(req.url).origin) || req.headers.get('Sec-Fetch-Site') === 'cross-site') return json(403, { error: 'Requests must come from the game.' });
  if (!apiKey && !claudeKey) return json(500, { error: 'Voice is not configured on the server.', reply: fallbackLine() });
  const session = (req.headers.get('X-Crane-Session') ?? '').slice(0, 64) || 'anon';
  const limiter = limiterFor(session);
  if (!limiter.allow(Date.now())) return limiter.capped
    ? json(429, { error: 'This session has used its live questions.', capped: true, reply: 'My voice is thinning out. Ask me again later, or work with what you have.' })
    : json(429, { error: 'Too many questions too quickly. Wait a moment.', reply: 'One question at a time. Even the dead need a breath.' });
  let body: z.infer<typeof Body>;
  try { body = Body.parse(await req.json()); } catch { return json(400, { error: 'Bad request.' }); }
  // Either a push-to-talk recording or typed text.
  if (!body.audio && !body.text?.trim()) return json(400, { error: 'Say or type something first.' });
  const started = Date.now(); let sttMs = 0;
  // Safe metadata for the debug panel: routes, model, timings. Never keys or prompts.
  const sttSource = body.audio && !body.text?.trim() ? 'inworld-stt' : 'text';
  let question = body.text?.trim().slice(0, MAX_QUESTION_CHARS) ?? '';
  let stt: { status: number; bytes?: number; seconds?: number; rate?: number; message?: string } | undefined;
  if (body.audio && !question) {
    const info = wavInfo(body.audio);
    if (!info || info.channels !== 1 || info.bits !== 16) return json(400, { error: 'Recording format not understood. Try again.', stt: { status: 0, message: 'bad wav header' } });
    try {
      if (!apiKey) throw Object.assign(new Error('no inworld key'), { status: 503 });
      const r = await transcribe(apiKey, body.audio, req.signal); question = r.transcript.slice(0, MAX_QUESTION_CHARS); sttMs = Date.now() - started;
      stt = { status: r.status, bytes: info.bytes, seconds: Math.round(info.seconds * 100) / 100, rate: info.rate };
    } catch (e) {
      const status = (e as { status?: number }).status ?? 0;
      return json(200, { transcript: '', reply: fallbackLine(1, body.character), error: `Speech recognition failed (${status || 'network'}). Hold V and try again.`, meta: { sttSource, sttMs: Date.now() - started }, stt: { status, bytes: info.bytes, seconds: info.seconds, rate: info.rate, message: ((e as { detail?: string }).detail ?? '').slice(0, 160) } });
    }
  }
  if (!question) return json(200, { transcript: '', reply: fallbackLine(0, body.character), error: 'No words recognised. Speak a little louder and closer to the mic.', empty: true, stt, meta: { sttSource, sttMs } });
  if (body.purpose !== 'talk') return json(200, { transcript: question, reply: '', stt, meta: { sttSource, sttMs }, timings: { sttMs, totalMs: Date.now() - started } });
  const focusId = body.focusId && objects[body.focusId] ? body.focusId : null;
  const ctx: TalkContext = {
    character: body.character, calls: body.calls as SuspectId[], question, focusId, focusDiscussed: Boolean(focusId && body.discussed.includes(focusId)),
    clues: body.clues.filter((c): c is ClueId => Object.hasOwn(clues, c)),
    discussed: body.discussed.filter(d => Object.hasOwn(objects, d)),
    room: body.room, objective: body.objective, history: body.history, ...(body.tone ? { tone: body.tone } : {}),
    notes: Object.fromEntries(Object.entries(body.notes).filter(([id]) => Object.hasOwn(objects, id))),
  };
  try {
    const t = Date.now();
    const messages = buildMessages(ctx);
    const key = replyCacheKey(ctx);
    const cached = REPLY_CACHE.get(key);
    const { text, model, route } = cached ?? await complete(apiKey, messages, req.signal, claudeKey);
    if (!cached) rememberReply(key, { text, model, route });
    const parts = splitReply(text);
    return json(200, { transcript: question, mood: callMood(ctx), reply: guardReply(parts.reply, ctx), note: focusId && ctx.character === 'elias' ? memoryNote(parts.note, question) : undefined, model, stt, meta: { sttSource, sttMs, llmRoute: route, ...(cached ? { cached: true } : {}), model, llmMs: Date.now() - t, promptChars: messages.reduce((n, m) => n + m.content.length, 0), promptHash: shortHash(messages[0]?.content ?? '') }, confirmed: confirmationAllowed(question, ctx.clues), timings: { sttMs, llmMs: Date.now() - t, totalMs: Date.now() - started } });
  } catch (e) {
    // No LLM (out of credits, offline): answer from the script instead of an error.
    const lastUser = [...body.history].reverse().find(t => t.role === 'user')?.content;
    const { reply, intent } = scriptedAnswerDetail(body.character, question, { focusId, studyOpen: body.studyOpen, spellKnown: body.spellKnown, clues: ctx.clues, inspected: body.inspected, calls: ctx.calls, turn: body.history.length / 2, ...(lastUser ? { previous: lastUser } : {}) });
    return json(200, { transcript: question, mood: callMood(ctx), reply, scripted: true, stt, meta: { sttSource, sttMs, llmRoute: 'scripted', intent, llmError: String((e as Error)?.message ?? 'llm failed').slice(0, 40) }, timings: { sttMs, totalMs: Date.now() - started } });
  }
}

/** Replies to the same question in the same game state, so a repeated question costs no LLM call.
 * shortcut: in memory per server instance and lost on restart; move to the edge cache if instances multiply. */
const REPLY_CACHE = new Map<string, { text: string; model: string; route: string }>();
const REPLY_CACHE_MAX = 500;
/** Who is asked, the question (case and punctuation ignored), what they look at, the clues held, the tone, and the
 * suspect's stress and trust: anything that changes the answer. History is left out so repeats across a call still hit. */
export function replyCacheKey(ctx: TalkContext): string {
  const q = ctx.question.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  // Elias's memory of the object changes his answer; a suspect's stress and trust change theirs.
  const mood = ctx.character === 'elias' ? (ctx.focusId && ctx.notes?.[ctx.focusId]) || '' : JSON.stringify(interrogationState(ctx));
  return [ctx.character, q, ctx.focusId ?? '', [...ctx.clues].sort().join(','), ctx.tone ?? '', mood].join('|');
}
/** For tests. */
export const clearReplyCache = () => REPLY_CACHE.clear();
function rememberReply(key: string, value: { text: string; model: string; route: string }) {
  if (REPLY_CACHE.size >= REPLY_CACHE_MAX) REPLY_CACHE.delete(REPLY_CACHE.keys().next().value!);
  REPLY_CACHE.set(key, value);
}

/** Short, non-reversible fingerprint of the system prompt, so the debug panel can tell prompts apart without showing them. */
export function shortHash(s: string): string { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, '0'); }
