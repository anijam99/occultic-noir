/**
 * Pre-generates every scripted line with Inworld and saves it in the repository (public/voice/),
 * so the game serves those lines as static files and never spends credits on them again.
 *
 *   INWORLD_API_KEY=... npm run voices          # only generates lines that are missing
 *   INWORLD_API_KEY=... npm run voices -- --force   # regenerates everything
 *   INWORLD_API_KEY=... npm run voices -- --max-seconds 300   # stop once 5 minutes of audio exist
 *
 * Lines are generated in priority order: the demo pitch, the wake-up introduction, the opening clip,
 * the phone greetings, then everything else. Durations are measured from the MP3 frames.
 *
 * Commit public/voice/ afterwards. Lines whose text changes get a new file automatically (the name is a hash).
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { scriptedVoiceLines, type VoiceLine } from '../src/game/voiceLines';
import { PITCH_LINES } from '../src/game/pitch';
import { INTRO } from '../src/game/story';
import { TRAILER_SPOKEN } from '../src/game/trailer';
import { CHARACTERS, CALLERS } from '../src/game/characters';
import { readFileSync } from 'node:fs';
import { pickVoice } from '../src/lib/inworldEndpoint';
import { voiceFileHash } from '../src/lib/voiceHash';

const key = process.env['INWORLD_API_KEY'];
if (!key) { console.error('Set INWORLD_API_KEY (the same key as the Lovable secret).'); process.exit(1); }
const force = process.argv.includes('--force');
const maxArg = process.argv.indexOf('--max-seconds');
const maxSeconds = maxArg > 0 ? Number(process.argv[maxArg + 1]) : Infinity;

/** Exact MP3 duration from its frame headers (MPEG 1/2/2.5 Layer III). */
export function mp3Seconds(buf: Buffer): number {
  const rates = [[11025, 12000, 8000], [0, 0, 0], [22050, 24000, 16000], [44100, 48000, 32000]];
  const kbps1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], kbps2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
  let i = 0, seconds = 0;
  if (buf.subarray(0, 3).toString() === 'ID3') i = 10 + ((buf[6]! & 127) << 21 | (buf[7]! & 127) << 14 | (buf[8]! & 127) << 7 | (buf[9]! & 127));
  while (i + 4 <= buf.length) {
    if (buf[i] !== 0xff || (buf[i + 1]! & 0xe0) !== 0xe0) { i++; continue; }
    const ver = (buf[i + 1]! >> 3) & 3, layer = (buf[i + 1]! >> 1) & 3, br = buf[i + 2]! >> 4, sr = (buf[i + 2]! >> 2) & 3, pad = (buf[i + 2]! >> 1) & 1;
    const rate = rates[ver]?.[sr] ?? 0, kbps = (ver === 3 ? kbps1 : kbps2)[br] ?? 0;
    if (layer !== 1 || !rate || !kbps) { i++; continue; }
    const samples = ver === 3 ? 1152 : 576, len = Math.floor((samples / 8) * kbps * 1000 / rate) + pad;
    if (len < 4) { i++; continue; }
    seconds += samples / rate; i += len;
  }
  return seconds;
}
const PRIORITY: ((l: VoiceLine) => boolean)[] = [
  l => PITCH_LINES.some(p => p.text === l.text),
  l => INTRO.includes(l.text),
  l => TRAILER_SPOKEN.some(t => t.line === l.text),
  l => CALLERS.some(id => CHARACTERS[id].greeting === l.text),
];
const rank = (l: VoiceLine) => { const i = PRIORITY.findIndex(f => f(l)); return i < 0 ? PRIORITY.length : i; };
const out = join(process.cwd(), 'public', 'voice');
mkdirSync(out, { recursive: true });

const voicesRes = await fetch(`https://api.inworld.ai/voices/v1/voices?${new URLSearchParams({ filter: 'source = "SYSTEM" AND lang_code = "en"', pageSize: '200' })}`, { headers: { Authorization: `Basic ${key}` } }).catch(() => null);
const voiceData = voicesRes?.ok ? await voicesRes.json() as { voices?: { voiceId?: string; name?: string; gender?: string }[] } : null;
const available = voiceData?.voices?.map(v => ({ id: String(v.voiceId ?? v.name ?? '').split('/').pop() ?? '', gender: String(v.gender ?? '').toLowerCase() })).filter(v => v.id) ?? null;
if (!available) console.warn('Could not list Inworld voices; using the voice names as written.');

async function generate(text: string, voice: string): Promise<Buffer> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch('https://api.inworld.ai/tts/v1/voice:stream', {
      method: 'POST', headers: { Authorization: `Basic ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model_id: 'inworld-tts-2', voice_id: voice, audio_config: { audio_encoding: 'MP3', speaking_rate: 1 }, delivery_mode: 'BALANCED', language: 'AUTO', text }),
    });
    if (res.status === 402) throw new Error('Inworld is out of credits.');
    if (res.status === 429 || res.status >= 500) { await new Promise(r => setTimeout(r, 1500 * (attempt + 1))); continue; }
    if (!res.ok) throw new Error(`Inworld TTS error ${res.status}`);
    const parts: Buffer[] = [];
    for (const line of (await res.text()).split('\n')) {
      if (!line.trim()) continue;
      const msg = JSON.parse(line) as { result?: { audioContent?: string }; error?: unknown };
      if (msg.error) throw new Error('Inworld could not generate this line.');
      if (msg.result?.audioContent) parts.push(Buffer.from(msg.result.audioContent, 'base64'));
    }
    if (!parts.length) throw new Error('Inworld returned no audio.');
    return Buffer.concat(parts);
  }
  throw new Error('Inworld kept rate-limiting; try again later.');
}

const lines = scriptedVoiceLines().map((l, i) => ({ l, i })).sort((a, b) => rank(a.l) - rank(b.l) || a.i - b.i).map(x => x.l);
const wanted = new Set(lines.map(l => voiceFileHash(l.text, l.voiceId, createHash)));
let made = 0, kept = 0, failed = 0, total = 0, skipped = 0;
const used = new Map<string, string>();
// One at a time so the audio budget is exact. Existing files count toward the budget too.
for (const l of lines) {
  const hash = voiceFileHash(l.text, l.voiceId, createHash);
  const file = join(out, `${hash}.mp3`);
  if (!force && existsSync(file)) { const secs = mp3Seconds(readFileSync(file)); if (total + secs > maxSeconds) { unlinkSync(file); skipped++; continue; } kept++; total += secs; continue; }
  const estimate = l.text.length / 14; // ~14 characters a second, only to avoid starting a line that can't fit
  if (total + estimate > maxSeconds) { skipped++; continue; }
  const voice = pickVoice(l.voiceId, available); used.set(l.voiceId, voice);
  try {
    const mp3 = await generate(l.text, voice); const secs = mp3Seconds(mp3);
    if (total + secs > maxSeconds) { skipped++; continue; }
    writeFileSync(file, mp3); total += secs; made++;
    process.stdout.write(`✓ [${rank(l)}] ${secs.toFixed(1)}s ${l.voiceId}${voice !== l.voiceId ? `→${voice}` : ''}: ${l.text.slice(0, 60)}\n`);
  } catch (e) { failed++; console.error(`✗ ${l.voiceId}: ${l.text.slice(0, 60)} (${(e as Error).message})`); if ((e as Error).message.includes('credits')) break; }
}
console.log(`Voices used: ${[...used].map(([a, b]) => a === b ? a : `${a}→${b}`).join(', ') || 'none'}`);
// Drop files for lines that no longer exist, then write the manifest the game checks first.
for (const f of readdirSync(out)) if (f.endsWith('.mp3') && !wanted.has(f.slice(0, -4))) unlinkSync(join(out, f));
const present = [...wanted].filter(h => existsSync(join(out, `${h}.mp3`))).sort();
writeFileSync(join(out, 'manifest.json'), `${JSON.stringify(present)}\n`);
console.log(`\n${made} generated, ${kept} already cached, ${failed} failed, ${skipped} left for later. ${present.length}/${lines.length} lines (${(total / 60).toFixed(1)} min of audio) are in public/voice/.`);
