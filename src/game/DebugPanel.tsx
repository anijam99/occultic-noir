import { TTS_SESSION_MAX } from '@/lib/inworldTts';
import { useSyncExternalStore } from 'react';
import { debugStore, redact, resetDebugLog, type DebugTurn, type TtsInfo, timingSummary } from '@/lib/debugLog';

/** Pretty JSON, redacted again on the way out and cut short so the panel stays light. */
const pretty = (v: unknown) => { const s = JSON.stringify(redact(v), null, 2) ?? ''; return s.length > 3000 ? `${s.slice(0, 3000)}\n… (${s.length} chars)` : s; };
const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

function Row({ k, v }: { k: string; v: React.ReactNode }) { return v === undefined || v === '' ? null : <div className="debug-row"><dt>{k}</dt><dd>{v}</dd></div>; }
function Tags({ list }: { list: string[] }) { return list.length ? <span className="debug-tags">{list.map(t => <i key={t}>{t}</i>)}</span> : <span className="debug-none">none</span>; }

function Turn({ t, tts, open }: { t: DebugTurn; tts: TtsInfo[]; open: boolean }) {
  const reply = t.brain?.reply ?? '';
  const voice = reply ? tts.filter(x => reply.startsWith(x.text.slice(0, 40)) || x.text.startsWith(reply.slice(0, 40))) : [];
  return <details className="debug-turn" open={open}>
    <summary><b>#{t.id}</b> {time(t.at)} · {t.context?.character ?? '?'} · {t.purpose}{t.roundTripMs !== undefined && ` · ${t.roundTripMs} ms`}{t.errors.length > 0 && <em> · error</em>}<span>“{t.stt?.transcript || '…'}”</span></summary>
    <h4>1 · Speech-to-text</h4>
    <dl><Row k="source" v={t.stt?.source}/><Row k="latency" v={t.stt?.ms !== undefined ? `${t.stt.ms} ms` : undefined}/><Row k="status" v={t.stt?.status}/><Row k="transcript" v={t.stt?.transcript}/><Row k="tone" v={t.stt?.tone}/></dl>
    {t.context && <><h4>2 · Context sent</h4><dl>
      <Row k="character" v={t.context.character}/>
      <Row k="looking at" v={t.context.focusId ? `${t.context.focusId} · ${t.context.focusName ?? ''}` : 'nothing'}/>
      {t.context.focusDetails && <Row k="object facts" v={<span className="debug-small">{t.context.focusDetails.join(' ')}</span>}/>}
      <Row k="room" v={t.context.room}/><Row k="objective" v={t.context.objective}/><Row k="stage" v={t.context.stage}/>
      <Row k="clues" v={<Tags list={t.context.clues}/>}/><Row k="discussed" v={<Tags list={t.context.discussed}/>}/><Row k="calls" v={<Tags list={t.context.calls}/>}/>
      <Row k="flags" v={<Tags list={t.context.flags}/>}/>
    </dl></>}
    {t.brain && <><h4>3 · Brain</h4><dl><Row k="route" v={t.brain.route}/><Row k="model" v={t.brain.model}/><Row k="intent" v={t.brain.intent}/><Row k="latency" v={t.brain.ms !== undefined ? `${t.brain.ms} ms` : undefined}/><Row k="why" v={t.brain.error}/><Row k="reply" v={t.brain.reply}/></dl></>}
    <h4>4 · Voice</h4>
    {voice.length ? <dl>{voice.map(v => <Row key={v.at} k={v.voiceId} v={`${v.source} · ${v.ms} ms${v.bytes ? ` · ${(v.bytes / 1024).toFixed(1)} kB` : ''}`}/>)}</dl> : <p className="debug-none">not spoken yet</p>}
    <details className="debug-raw"><summary>5 · Raw request and response</summary><pre>{pretty({ request: t.request, response: t.response })}</pre></details>
    {t.errors.length > 0 && <><h4>6 · Errors</h4>{t.errors.map((e, i) => <pre key={i} className="debug-error">{e.message}{e.stack ? `\n${e.stack}` : ''}</pre>)}</>}
  </details>;
}

/** Judges' debug panel: toggled with the backtick key or ?debug=1. Read-only, so it never takes keys from play. */
export default function DebugPanel() {
  const s = useSyncExternalStore(debugStore.subscribe, debugStore.get, debugStore.get);
  const med = timingSummary(s);
  const trips = s.counters.roundTrips, avg = trips.length ? Math.round(trips.reduce((a, b) => a + b, 0) / trips.length) : undefined;
  return <aside className="debug-panel" aria-label="Debug panel">
    <header><strong>DEBUG</strong><span>` to hide</span><button type="button" onClick={resetDebugLog}>clear</button></header>
    <div className="debug-counters">
      <span className={`debug-light light-${s.inworld.replace(/\s/g, '-')}`} title={s.inworldDetail}/><b>Inworld: {s.inworld}</b>{s.inworldDetail && <small>last: {s.inworldDetail}</small>}
      <div>Inworld calls · STT {s.counters.stt} · LLM {s.counters.llm} · TTS {s.counters.tts} / {TTS_SESSION_MAX} live voices this session</div>
      <div>Voice cache · {s.counters.cacheHits} hits · {s.counters.cacheMisses} misses</div>
      <div>Avg round trip · {avg !== undefined ? `${avg} ms` : '—'} ({trips.length} turns)</div>
        <div>Medians · STT {med.sttMs ?? '—'} · LLM {med.llmMs ?? '—'} · voice {med.ttsMs ?? '—'} · cached voice {med.cachedVoiceMs ?? '—'} ms <button type="button" className="debug-copy" onClick={() => void navigator.clipboard?.writeText(JSON.stringify(med, null, 2))}>Copy timings</button></div>
    </div>
    {s.turns.length === 0 ? <p className="debug-none">Hold V and say something: each turn appears here.</p> : s.turns.map((t, i) => <Turn key={t.id} t={t} tts={s.tts} open={i === 0}/>)}
    {s.tts.length > 0 && <details className="debug-turn"><summary>All voice lines ({s.tts.length})</summary><dl>{s.tts.map(v => <Row key={v.at + v.text} k={v.voiceId} v={<>{v.source} · {v.ms} ms{v.bytes ? ` · ${(v.bytes / 1024).toFixed(1)} kB` : ''}<span className="debug-small"> “{v.text.slice(0, 60)}”</span></>}/>)}</dl></details>}
  </aside>;
}
