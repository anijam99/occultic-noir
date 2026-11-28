/**
 * Judges' debug log: what happened on each conversation turn (speech-to-text, the context sent, the brain's route,
 * the voice) plus session counters. A tiny external store read by DebugPanel with useSyncExternalStore.
 * Everything that can carry a secret goes through `redact` before it is stored.
 */

export type SttInfo = { tone?: 'whisper' | 'calm' | 'loud'; source: 'Inworld STT' | 'browser speech' | 'browser speech (Inworld STT failed)' | 'Whisper in the browser, free (Inworld STT failed)' | 'typed'; ms?: number; status?: number | string; transcript: string };
export type ContextInfo = { character: string; focusId: string | null; focusName?: string; focusDetails?: string[]; room: string; objective: string; stage: string; clues: string[]; discussed: string[]; calls: string[]; flags: string[] };
export type BrainInfo = { route: string; model?: string; intent?: string; ms?: number; reply: string; error?: string };
export type TtsInfo = { source: string; voiceId: string; ms: number; bytes?: number; text: string; at: number };
export type DebugTurn = { id: number; at: number; purpose: string; roundTripMs?: number; stt?: SttInfo; context?: ContextInfo; brain?: BrainInfo; request?: unknown; response?: unknown; errors: { message: string; stack?: string }[] };
export type InworldLight = 'unknown' | 'ok' | 'out of credits' | 'unreachable' | 'session cap reached';
export type DebugState = {
  turns: DebugTurn[]; tts: TtsInfo[];
  counters: { stt: number; llm: number; tts: number; cacheHits: number; cacheMisses: number; roundTrips: number[] };
  inworld: InworldLight; inworldDetail: string;
};

let state: DebugState = { turns: [], tts: [], counters: { stt: 0, llm: 0, tts: 0, cacheHits: 0, cacheMisses: 0, roundTrips: [] }, inworld: 'unknown', inworldDetail: '' };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());
export const debugStore = {
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; },
  get: () => state,
};
let nextId = 1;
const MAX_TURNS = 40;

export function startTurn(purpose: string, request: unknown): number {
  const id = nextId++;
  state = { ...state, turns: [{ id, at: Date.now(), purpose, request: redact(request), errors: [] }, ...state.turns].slice(0, MAX_TURNS) };
  emit(); return id;
}
export function updateTurn(id: number, patch: Partial<Omit<DebugTurn, 'id' | 'errors'>> & { error?: unknown }) {
  const { error, ...rest } = patch;
  state = { ...state, turns: state.turns.map(t => t.id !== id ? t : {
    ...t, ...rest,
    ...(rest.request !== undefined ? { request: redact(rest.request) } : {}),
    ...(rest.response !== undefined ? { response: redact(rest.response) } : {}),
    errors: error ? [...t.errors, errorInfo(error)] : t.errors,
  }) };
  if (rest.roundTripMs !== undefined) state = { ...state, counters: { ...state.counters, roundTrips: [...state.counters.roundTrips, rest.roundTripMs].slice(-50) } };
  emit();
}
export function countInworld(kind: 'stt' | 'llm' | 'tts') { state = { ...state, counters: { ...state.counters, [kind]: state.counters[kind] + 1 } }; emit(); }
export function logTts(info: Omit<TtsInfo, 'at'>) {
  const hit = /cache|repo/i.test(info.source);
  state = { ...state, tts: [{ ...info, text: info.text.slice(0, 160), at: Date.now() }, ...state.tts].slice(0, 60), counters: { ...state.counters, cacheHits: state.counters.cacheHits + (hit ? 1 : 0), cacheMisses: state.counters.cacheMisses + (hit ? 0 : 1) } };
  emit();
}
/** Inworld status light from the last HTTP status seen (or a network failure). */
export function noteInworldStatus(status: number | 'network' | 'capped', where: string) {
  const light: InworldLight = status === 'capped' ? 'session cap reached' : status === 'network' ? 'unreachable' : status === 402 ? 'out of credits' : status === 401 || status === 403 ? 'unreachable' : status >= 200 && status < 300 ? 'ok' : status === 429 || status >= 500 ? 'unreachable' : state.inworld;
  state = { ...state, inworld: light, inworldDetail: `${where}: ${status}` }; emit();
}
function errorInfo(e: unknown) {
  const err = e instanceof Error ? e : new Error(String(e));
  return { message: redactString(err.message), ...(err.stack ? { stack: redactString(err.stack).slice(0, 1200) } : {}) };
}

const SECRET_KEY = /(^|_|-)(api[-_]?key|key|token|secret|password|authorization|auth|cookie|bearer)$|apikey|authorization|password|secret|token/i;
const SECRET_VALUE = /\b(Basic|Bearer)\s+[A-Za-z0-9+/=._-]{8,}|\b(sk|pk|rk)-[A-Za-z0-9_-]{12,}|\bey[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{6,}/g;
export function redactString(s: string): string { return s.replace(SECRET_VALUE, '[redacted]'); }
/** Removes anything that could be a credential, and shortens long values (audio is base64). */
export function redact(value: unknown, depth = 0): unknown {
  if (depth > 6) return '…';
  if (typeof value === 'string') { const s = redactString(value); return s.length > 400 ? `${s.slice(0, 120)}… (${s.length} chars)` : s; }
  if (Array.isArray(value)) return value.slice(0, 30).map(v => redact(v, depth + 1));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, SECRET_KEY.test(k) ? '[redacted]' : redact(v, depth + 1)]));
  }
  return value;
}
/** For tests and the panel's "clear" button. */
const median = (xs: number[]) => { const s = xs.filter(n => Number.isFinite(n)).sort((a, b) => a - b); return s.length ? Math.round(s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2) : undefined; };
/** Median timings of live Inworld calls this session, for the Technical Demo's code cards (Copy timings in the debug panel). */
export function timingSummary(s: DebugState = state) {
  const live = s.tts.filter(t => /^Inworld/.test(t.source));
  // The game logs the route as 'Inworld Router'; older logs and tests use 'inworld-router'. Cached replies are excluded.
  const router = s.turns.filter(t => /^inworld[- ]router$/i.test(t.brain?.route ?? ''));
  return {
    sttMs: median(s.turns.filter(t => t.stt?.source === 'Inworld STT').map(t => t.stt!.ms ?? NaN)),
    llmMs: median(router.map(t => t.brain!.ms ?? NaN)),
    ttsMs: median(live.map(t => t.ms)),
    cachedVoiceMs: median(s.tts.filter(t => /cache|repo|memory|IndexedDB/i.test(t.source)).map(t => t.ms)),
    roundTripMs: median(s.counters.roundTrips),
    samples: { stt: s.turns.filter(t => t.stt?.source === 'Inworld STT').length, llm: router.length, tts: live.length },
  };
}
export function resetDebugLog() { state = { turns: [], tts: [], counters: { stt: 0, llm: 0, tts: 0, cacheHits: 0, cacheMisses: 0, roundTrips: [] }, inworld: 'unknown', inworldDetail: '' }; emit(); }
