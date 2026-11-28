import { prefetchFreeTranscriber, transcribeFree } from '@/lib/whisper/freeTranscribe';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MicCapture, type ClipStats, type MicStatus } from '@/lib/micCapture';
import type { Tone } from '@/lib/tone';
import { MAX_HISTORY_TURNS, confessionAllowed, confirmationAllowed, fallbackLine, isCannedLine, scriptedAnswerDetail, type Turn } from '@/game/craneBrain';
import type { CharacterId } from '@/game/characters';
import { objects, type ClueId } from '@/game/story';
import { stageOf } from '@/game/scriptedReplies';
import { countInworld, noteInworldStatus, startTurn, updateTurn, type ContextInfo } from '@/lib/debugLog';

/** Safe metadata the crane-talk route returns for the debug panel. */
type ServerMeta = { sttSource?: string; sttMs?: number; llmRoute?: 'claude' | 'inworld-router' | 'scripted'; cached?: boolean; model?: string; intent?: string; llmMs?: number; llmError?: string; promptChars?: number; promptHash?: string };
/** What the brain was told on this turn, for the debug panel. */
function debugContext(character: CharacterId, focusId: string | null, snap: TalkSnapshot, said: string): ContextInfo {
  const found = snap.clues as ClueId[];
  const o = focusId ? objects[focusId] : undefined;
  const flags = [character === 'elias' && confirmationAllowed(said, found) ? 'CONFIRMATION_ALLOWED' : '', character === 'samuel' && confessionAllowed(found) ? 'CONFESSION_ALLOWED' : ''].filter(Boolean);
  return { character, focusId, ...(o ? { focusName: o.name, focusDetails: [...o.lines, o.followup] } : {}), room: snap.room, objective: snap.objective,
    stage: stageOf({ focusId, studyOpen: snap.studyOpen, spellKnown: snap.spellKnown, clues: snap.clues, inspected: snap.inspected }), clues: snap.clues, discussed: snap.discussed, calls: snap.calls, flags };
}

export type VoiceState = 'off' | 'ready' | 'listening' | 'thinking' | 'blocked' | 'nodevice' | 'unsupported' | 'iframe';
/** Last push-to-talk attempt, for the Settings debug readout and the mic check. */
export type VoiceDebug = Partial<ClipStats> & { outcome: string; sttStatus?: number | string; transcript?: string; serverSeconds?: number; serverRate?: number; message?: string; at: number };
export const CLIP_REASON = { short: 'Too short — hold the key the whole time you speak.', silent: 'Silent recording — the mic sent no sound. Check the input device.', nocontext: 'Microphone not connected yet.' } as const;
export type TalkSnapshot = { focusId: string | null; room: string; objective: string; clues: string[]; discussed: string[]; calls: string[]; notes: Record<string, string>; studyOpen: boolean; spellKnown: boolean; inspected: string[] };

/** Minimal Web Speech API surface (not in TypeScript's DOM lib). */
type BrowserRecognition = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; abort(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };
function newRecognition(): BrowserRecognition | null {
  const w = typeof window === 'undefined' ? undefined : window as unknown as Record<string, (new () => BrowserRecognition) | undefined>;
  const Ctor = w?.['SpeechRecognition'] ?? w?.['webkitSpeechRecognition'];
  if (!Ctor) return null;
  try { const r = new Ctor(); r.lang = 'en-US'; r.interimResults = true; r.continuous = true; return r; } catch { return null; }
}
/** After Inworld speech-to-text fails, send the browser's transcript directly for this long. */
const STT_DOWN_MS = 5 * 60_000;
export type TalkPurpose = 'talk' | 'accuse' | 'spell' | 'dial';
/** The suspect's state on a call, from the server (craneBrain.callMood), plus the Inworld pieces that answered. */
export type CallMood = { stress: number; trust: number; mood: string; confrontedTitle?: string };
export type TalkPipeline = { stt?: string; sttMs?: number; llm?: string; llmMs?: number };
export type TalkResult = { mood?: CallMood; pipeline?: TalkPipeline; transcript: string; reply: string; focusId: string | null; purpose: TalkPurpose; character: CharacterId; tone?: Tone; typed?: boolean; note?: string; error?: string; ms: number; empty?: boolean };

const MIN_GAP_MS = 1200;
const QUIET_LEVEL = 0.02, QUIET_MS = 2000;

/** Push-to-talk conversation with Crane. Per-frame work (meters, waveforms) reads `mic` directly; React state changes only on state transitions. */
export function useCraneVoice(getSnapshot: () => TalkSnapshot, onResult: (r: TalkResult) => void) {
  const mic = useRef<MicCapture | null>(null);
  /** Tone of the last spoken clip; typed text has none. */
  const clipTone = useRef<Tone | undefined>(undefined);

  const [state, setState] = useState<VoiceState>('off');
  const [quiet, setQuiet] = useState(false);
  const [error, setError] = useState('');
  const [deviceLabel, setDeviceLabel] = useState('');
  const [debug, setDebug] = useState<VoiceDebug | null>(null);
  const clipStats = useRef<Partial<ClipStats>>({});
  /** Each person keeps their own conversation. */
  const history = useRef<Partial<Record<CharacterId, Turn[]>>>({});
  const characterRef = useRef<CharacterId>('elias');
  const focusRef = useRef<string | null>(null);
  const purposeRef = useRef<TalkPurpose>('talk');
  const lastSend = useRef(0);
  const session = useRef('');
  const pending = useRef<AbortController | null>(null);
  const quietTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const snapshot = useRef(getSnapshot); snapshot.current = getSnapshot;
  const result = useRef(onResult); result.current = onResult;
  const stateRef = useRef(state); stateRef.current = state;

  useEffect(() => { session.current = crypto.randomUUID(); return () => { mic.current?.close(); pending.current?.abort(); recog.current?.r.abort(); if (quietTimer.current) clearInterval(quietTimer.current); }; }, []);

  const mapStatus = (s: MicStatus): VoiceState => s === 'ready' ? 'ready' : s === 'off' ? 'off' : s;
  const openMic = useCallback(async (deviceId?: string) => {
    mic.current ??= new MicCapture();
    const s = await mic.current.open(deviceId);
    setDeviceLabel(mic.current.deviceLabel); setState(mapStatus(s)); setError('');
    return s;
  }, []);

  /** The browser's own transcript of the current push-to-talk (Web Speech API), used when Inworld speech-to-text is unavailable. */
  const recog = useRef<{ r: BrowserRecognition; text: string; ended: Promise<void> } | null>(null);
  const sttDownUntil = useRef(0);
  /** How long the browser recogniser took to hand over its last words after the key was released. */
  const browserMs = useRef(0);

  const send = useCallback(async (payload: { audio?: string; text?: string }, focusId: string | null, purpose: TalkPurpose, character: CharacterId, browserText = '') => {
    const wait = MIN_GAP_MS - (Date.now() - lastSend.current);
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    lastSend.current = Date.now();
    pending.current?.abort(); const ac = new AbortController(); pending.current = ac;
    const before = stateRef.current; setState('thinking'); setError('');
    const t0 = performance.now(); const snap = snapshot.current();
    const turns = history.current[character] ?? [];
    let clientIntent = '';
    const lastAsked = [...turns].reverse().find(t => t.role === 'user')?.content;
    const scripted = (text: string) => { const r = scriptedAnswerDetail(character, text, { focusId, studyOpen: snap.studyOpen, spellKnown: snap.spellKnown, clues: snap.clues, inspected: snap.inspected, calls: snap.calls, turn: turns.length / 2, ...(lastAsked ? { previous: lastAsked } : {}) }); clientIntent = r.intent; return r.reply; };
    // Spoken (audio, or words the browser or Whisper heard) carries the tone; typed text does not.
    const tone = payload.audio || browserText ? clipTone.current : undefined;
    const bodyFor = (p: { audio?: string; text?: string }) => ({ ...p, ...(tone ? { tone } : {}), purpose, character, focusId, notes: snap.notes, room: snap.room, objective: snap.objective, clues: snap.clues, discussed: snap.discussed, calls: snap.calls, studyOpen: snap.studyOpen, spellKnown: snap.spellKnown, inspected: snap.inspected, history: turns });
    const dbg = startTurn(purpose, { method: 'POST', url: '/api/public/crane-talk', body: bodyFor(payload) });
    updateTurn(dbg, { context: debugContext(character, focusId, snap, payload.text || browserText) });
    let retried = false, viaWhisper = false;
    const post = async (p: { audio?: string; text?: string }) => {
      const res = await fetch('/api/public/crane-talk', { method: 'POST', signal: ac.signal, headers: { 'Content-Type': 'application/json', 'X-Crane-Speech': '1', 'X-Crane-Session': session.current },
        body: JSON.stringify(bodyFor(p)) });
      const data = await res.json().catch(() => ({ error: `Server error ${res.status}.` })) as { transcript?: string; reply?: string; note?: string; error?: string; empty?: boolean; model?: string; mood?: CallMood; stt?: { status: number; seconds?: number; rate?: number; message?: string }; meta?: ServerMeta };
      if (p.audio) { countInworld('stt'); noteInworldStatus(data.stt?.status ?? res.status, 'speech-to-text'); }
      if (data.meta?.llmRoute && data.meta.llmRoute !== 'claude' && !data.meta.cached) { countInworld('llm'); const m = /(\d{3})/.exec(data.meta.llmError ?? ''); noteInworldStatus(data.meta.llmRoute === 'inworld-router' ? 200 : m ? Number(m[1]) : 'network', 'LLM'); }
      return { res, data };
    };
    try {
      let { res, data } = await post(payload);
      if (payload.audio) setDebug({ ...clipStats.current, outcome: data.error ? (data.empty ? 'no words' : 'error') : 'ok', sttStatus: data.stt?.status ?? res.status, transcript: data.transcript ?? '', ...(data.stt?.seconds !== undefined ? { serverSeconds: data.stt.seconds } : {}), ...(data.stt?.rate ? { serverRate: data.stt.rate } : {}), ...(data.error || data.stt?.message ? { message: [data.error, data.stt?.message].filter(Boolean).join(' · ') } : {}), at: Date.now() });
      // Inworld speech-to-text failed (out of credits, no key, an error) rather than hearing silence: skip it for a while
      // and get the free in-browser transcriber ready.
      const sttFailed = Boolean(payload.audio && !data.transcript && !(data.empty && (data.stt?.status ?? 0) === 200));
      if (sttFailed) { sttDownUntil.current = Date.now() + STT_DOWN_MS; prefetchFreeTranscriber(); }
      // Inworld heard nothing (or failed) but the browser did: use the browser's words.
      if (payload.audio && !data.transcript && browserText) {
        sttDownUntil.current = Date.now() + STT_DOWN_MS;
        retried = true;
        ({ res, data } = await post({ text: browserText }));
      } else if (sttFailed && payload.audio) {
        // No browser speech recognition (Firefox, Brave…) or it heard nothing: transcribe for free with Whisper in the browser.
        const free = await transcribeFree(payload.audio);
        if (free.text) { retried = true; viaWhisper = true; browserMs.current = free.ms; ({ res, data } = await post({ text: free.text })); }
      }
      const transcript = data.transcript || payload.text || (data.error ? '' : browserText);
      let reply = '', error = data.error;
      if (purpose === 'talk') {
        reply = data.reply || '';
        if (transcript && (error || !reply || isCannedLine(reply))) { reply = scripted(transcript); error = undefined; }
        if (!reply) reply = fallbackLine(1, character);
      } else if (transcript) error = undefined;
      if (purpose === 'talk' && transcript && !error) history.current[character] = [...turns, { role: 'user' as const, content: transcript }, { role: 'assistant' as const, content: reply }].slice(-MAX_HISTORY_TURNS * 2);
      if (error) setError(error);
      const ms = Math.round(performance.now() - t0), meta = data.meta;
      updateTurn(dbg, {
        roundTripMs: ms, response: data, context: debugContext(character, focusId, snap, transcript),
        stt: { ...(tone ? { tone } : {}), source: payload.audio ? (viaWhisper ? 'Whisper in the browser, free (Inworld STT failed)' : retried ? 'browser speech (Inworld STT failed)' : meta?.sttSource === 'text' ? 'browser speech' : 'Inworld STT') : browserText ? 'browser speech' : 'typed', ...(meta?.sttMs !== undefined && !retried ? { ms: meta.sttMs } : browserMs.current ? { ms: browserMs.current } : {}), ...(data.stt?.status !== undefined ? { status: data.stt.status } : {}), transcript },
        ...(purpose === 'talk' ? { brain: clientIntent ? { route: 'scripted fallback (in the browser)', intent: clientIntent, reply, ...(meta?.llmError ? { error: meta.llmError } : {}) }
          : meta?.cached ? { route: 'reply cache (same question, same state)', ...(meta.model ? { model: meta.model } : {}), ...(meta.llmMs !== undefined ? { ms: meta.llmMs } : {}), reply }
          : meta?.llmRoute === 'claude' ? { route: 'Claude', ...(meta.model ? { model: meta.model } : {}), ...(meta.llmMs !== undefined ? { ms: meta.llmMs } : {}), reply }
          : meta?.llmRoute === 'inworld-router' ? { route: 'Inworld Router', ...(meta.model ? { model: meta.model } : {}), ...(meta.llmMs !== undefined ? { ms: meta.llmMs } : {}), reply }
          : { route: 'scripted fallback (server)', ...(meta?.intent ? { intent: meta.intent } : {}), ...(meta?.llmError ? { error: meta.llmError } : {}), reply } } : { brain: { route: `transcribe only (${purpose})`, reply: '' } }),
        ...(data.error ? { error: new Error(data.error) } : {}),
      });
      const pipeline: TalkPipeline = { stt: payload.audio ? (viaWhisper ? 'Whisper (browser)' : retried ? 'browser speech' : 'Inworld STT') : 'typed', ...(meta?.sttMs !== undefined && !retried && payload.audio ? { sttMs: meta.sttMs } : {}),
        llm: meta?.cached ? 'reply cache' : meta?.llmRoute === 'inworld-router' ? `Inworld Router · ${meta.model ?? ''}` : meta?.llmRoute === 'claude' ? 'Claude fallback' : 'scripted', ...(meta?.llmMs !== undefined ? { llmMs: meta.llmMs } : {}) };
      result.current({ transcript, reply, focusId, purpose, character, pipeline, ...(data.mood ? { mood: data.mood } : {}), ...(tone ? { tone } : {}), ...(payload.text && !browserText ? { typed: true } : {}), ...(data.note ? { note: data.note } : {}), ms: Math.round(performance.now() - t0), ...(error ? { error } : {}), ...(data.empty && error ? { empty: true } : {}) });
    } catch (e) {
      if (ac.signal.aborted) return;
      const transcript = payload.text || browserText;
      noteInworldStatus('network', 'crane-talk');
      updateTurn(dbg, { error: e, roundTripMs: Math.round(performance.now() - t0), stt: { source: browserText ? 'browser speech' : payload.text ? 'typed' : 'Inworld STT', transcript } });
      if (transcript) {
        // Server unreachable: answer locally so the game can still be finished.
        const reply = purpose === 'talk' ? scripted(transcript) : '';
        if (purpose === 'talk') updateTurn(dbg, { brain: { route: 'scripted fallback (in the browser)', intent: clientIntent, reply, error: 'server unreachable' } });
        if (purpose === 'talk') history.current[character] = [...turns, { role: 'user' as const, content: transcript }, { role: 'assistant' as const, content: reply }].slice(-MAX_HISTORY_TURNS * 2);
        result.current({ transcript, reply, focusId, purpose, character, ms: Math.round(performance.now() - t0) });
        return;
      }
      const msg = 'Couldn’t reach the line. Check your connection and try again.'; setError(msg);
      setDebug({ ...clipStats.current, outcome: 'network', sttStatus: 'network', message: msg, at: Date.now() });
      result.current({ transcript: '', reply: purpose === 'talk' ? fallbackLine(0, character) : '', focusId, purpose, character, error: msg, ms: Math.round(performance.now() - t0) });
      void e;
    } finally { if (pending.current === ac) { pending.current = null; setState(mic.current?.status === 'ready' ? 'ready' : before === 'thinking' || before === 'listening' ? 'off' : before); } }
  }, []);

  const startRecognition = () => {
    recog.current?.r.abort(); recog.current = null;
    const r = newRecognition(); if (!r) return;
    let done = () => {}; const ended = new Promise<void>(res => { done = res; });
    const entry = { r, text: '', ended }; recog.current = entry;
    r.onresult = e => { entry.text = Array.from(e.results, x => x[0]?.transcript ?? '').join(' ').replace(/\s+/g, ' ').trim(); };
    r.onend = () => done(); r.onerror = () => done();
    try { r.start(); } catch { done(); }
  };
  /** Stops the browser recogniser and waits briefly for its last words. */
  const finishRecognition = async () => {
    const entry = recog.current; recog.current = null; browserMs.current = 0; if (!entry) return '';
    const t = performance.now();
    try { entry.r.stop(); } catch { /* already stopped */ }
    await Promise.race([entry.ended, new Promise(r => setTimeout(r, 1200))]);
    browserMs.current = Math.round(performance.now() - t);
    return entry.text.slice(0, 300);
  };

  const beginListening = useCallback((focusId: string | null, purpose: TalkPurpose = 'talk', character: CharacterId = 'elias') => {
    const m = mic.current; if (!m || m.status !== 'ready' || stateRef.current === 'listening') return false;
    focusRef.current = focusId; purposeRef.current = purpose; characterRef.current = character; if (!m.start()) return false;
    startRecognition();
    stateRef.current = 'listening'; setState('listening'); setQuiet(false); setError('');
    let loudAt = performance.now();
    if (quietTimer.current) clearInterval(quietTimer.current);
    quietTimer.current = setInterval(() => { const now = performance.now(); if (m.level() > QUIET_LEVEL) { loudAt = now; setQuiet(false); } else if (now - loudAt > QUIET_MS) setQuiet(true); }, 100);
    return true;
  }, []);

  const endListening = useCallback(() => {
    if (stateRef.current !== 'listening') return;
    if (quietTimer.current) { clearInterval(quietTimer.current); quietTimer.current = null; }
    stateRef.current = 'ready';
    const clip = mic.current?.stop(); setQuiet(false);
    if (!clip) { setState('ready'); return; }
    clipTone.current = clip.tone;
    const { ok: _ok, ...rest } = clip; const stats: Partial<ClipStats> = { ...(clip.tone ? { tone: clip.tone } : {}), seconds: Math.round(clip.seconds * 100) / 100, inputRate: clip.inputRate, sentRate: clip.sentRate, bytes: clip.bytes, peak: Math.round(clip.peak * 1000) / 1000, contextState: clip.contextState }; void rest;
    clipStats.current = stats;
    const focus = focusRef.current, purpose = purposeRef.current, character = characterRef.current;
    setState('thinking');
    void finishRecognition().then(browserText => {
      if (!clip.ok && !browserText) { setState('ready'); setError(CLIP_REASON[clip.reason]); setDebug({ ...stats, outcome: clip.reason, message: CLIP_REASON[clip.reason], at: Date.now() }); return; }
      // Inworld speech-to-text known to be down (or the clip was unusable): send the browser's words directly.
      if (browserText && (!clip.ok || Date.now() < sttDownUntil.current)) void send({ text: browserText }, focus, purpose, character, browserText);
      else if (clip.ok && Date.now() < sttDownUntil.current) void transcribeFree(clip.audio).then(free => {
        if (free.text) { browserMs.current = free.ms; void send({ text: free.text }, focus, purpose, character, free.text); }
        else { setState('ready'); setError('No words recognised. Speak a little louder and closer to the mic.'); setDebug({ ...stats, outcome: 'no words', message: `free transcription: ${free.error ?? 'no words'}`, at: Date.now() }); }
      });
      else if (clip.ok) void send({ audio: clip.audio }, focus, purpose, character, browserText);
    });
  }, [send]);

  /** Typed instead of spoken: same routing, no speech recognition. */
  const sendText = useCallback((text: string, focusId: string | null, purpose: TalkPurpose = 'talk', character: CharacterId = 'elias') => {
    const t = text.trim().slice(0, 300); if (!t || stateRef.current === 'thinking') return false;
    void send({ text: t }, focusId, purpose, character); return true;
  }, [send]);

  return { sendText, mic, state, quiet, error, setError, deviceLabel, debug, openMic, beginListening, endListening, listeningFocus: focusRef };
}
