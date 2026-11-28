/**
 * Free fallback transcription for push-to-talk clips (see whisper.worker.ts). The game's recorder sends 16 kHz,
 * 16-bit mono WAV as base64; Whisper wants 16 kHz Float32 samples.
 */
const TARGET_RATE = 16000;
/** Whisper sometimes "hears" these in near-silence; treat them as no words. */
const HALLUCINATIONS = /^\W*(\[?(blank_audio|silence|music|inaudible)\]?|you|thank you\.?|thanks for watching!?)\W*$/i;

/** 16-bit PCM WAV (base64) → Float32 samples at 16 kHz. Returns null for anything that isn't 16-bit PCM. */
export function wavToFloat32(b64: string): Float32Array | null {
  const bin = atob(b64), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const view = new DataView(bytes.buffer);
  if (bytes.length < 44 || view.getUint32(0, false) !== 0x52494646 || view.getUint32(8, false) !== 0x57415645) return null;
  let p = 12, rate = TARGET_RATE, channels = 1, bits = 16, dataAt = -1, dataLen = 0;
  while (p + 8 <= bytes.length) {
    const id = view.getUint32(p, false), size = view.getUint32(p + 4, true);
    if (id === 0x666d7420) { channels = view.getUint16(p + 10, true); rate = view.getUint32(p + 12, true); bits = view.getUint16(p + 22, true); }
    if (id === 0x64617461) { dataAt = p + 8; dataLen = Math.min(size, bytes.length - dataAt); break; }
    p += 8 + size + (size % 2);
  }
  if (dataAt < 0 || bits !== 16) return null;
  const frames = Math.floor(dataLen / 2 / channels), mono = new Float32Array(frames);
  for (let f = 0; f < frames; f++) { let s = 0; for (let c = 0; c < channels; c++) s += view.getInt16(dataAt + (f * channels + c) * 2, true); mono[f] = s / channels / 32768; }
  if (rate === TARGET_RATE) return mono;
  const out = new Float32Array(Math.floor(frames * TARGET_RATE / rate)), step = rate / TARGET_RATE;
  for (let i = 0; i < out.length; i++) { const x = i * step, i0 = Math.floor(x), t = x - i0; out[i] = (mono[i0] ?? 0) * (1 - t) + (mono[i0 + 1] ?? mono[i0] ?? 0) * t; }
  return out;
}

export function cleanTranscript(text: string): string { const t = text.replace(/\s+/g, ' ').trim(); return HALLUCINATIONS.test(t) ? '' : t; }

let worker: Worker | null = null, nextId = 1;
const pending = new Map<number, (r: { text?: string; ready?: boolean; error?: string }) => void>();
function getWorker(): Worker | null {
  if (typeof window === 'undefined' || typeof Worker === 'undefined') return null;
  if (!worker) {
    worker = new Worker(new URL('./whisper.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ id: number; text?: string; ready?: boolean; error?: string }>) => { pending.get(e.data.id)?.(e.data); pending.delete(e.data.id); };
    worker.onerror = () => { pending.forEach(r => r({ error: 'worker failed' })); pending.clear(); worker?.terminate(); worker = null; };
  }
  return worker;
}
function ask(msg: { type: 'load' } | { type: 'transcribe'; audio: Float32Array }, timeoutMs: number) {
  const w = getWorker(); if (!w) return Promise.resolve({ error: 'no workers' } as { text?: string; error?: string });
  const id = nextId++;
  return new Promise<{ text?: string; ready?: boolean; error?: string }>(resolve => {
    const timer = setTimeout(() => { pending.delete(id); resolve({ error: 'timed out' }); }, timeoutMs);
    pending.set(id, r => { clearTimeout(timer); resolve(r); });
    w.postMessage({ id, ...msg }, msg.type === 'transcribe' ? [msg.audio.buffer] : []);
  });
}

let warm = false;
/** Start downloading the model in the background (called as soon as Inworld speech-to-text fails once). */
export function prefetchFreeTranscriber() { if (warm) return; warm = true; void ask({ type: 'load' }, 120_000).then(r => { if (r.error) warm = false; }); }

/** Transcribe a push-to-talk clip for free in the browser. Resolves '' when nothing was understood or it failed. */
export async function transcribeFree(wavBase64: string): Promise<{ text: string; ms: number; error?: string }> {
  const t0 = performance.now(), audio = wavToFloat32(wavBase64);
  if (!audio || audio.length < TARGET_RATE * .3) return { text: '', ms: 0, error: 'clip too short' };
  // The first use may include the model download; later clips take well under a second or two.
  const r = await ask({ type: 'transcribe', audio }, warm ? 45_000 : 90_000); warm = !r.error || warm;
  return { text: cleanTranscript(r.text ?? ''), ms: Math.round(performance.now() - t0), ...(r.error ? { error: r.error } : {}) };
}
