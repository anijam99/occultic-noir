import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { ArrowRight, Keyboard, Mic, MicOff, RotateCcw, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MicCapture } from '@/lib/micCapture';
import type { VoiceDebug } from '@/hooks/useCraneVoice';

/** Press-and-hold handlers with pointer capture: one start per press, one end per release, no leave/repeat restarts. */
export function holdHandlers(onStart: () => void, onEnd: () => void) {
  return {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => { if (e.button !== 0) return; e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); onStart(); },
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => { e.stopPropagation(); if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId); onEnd(); },
    onPointerCancel: () => onEnd(),
    onLostPointerCapture: () => onEnd(),
    onClick: (e: React.MouseEvent) => e.stopPropagation(),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };
}

/** Seconds since `active` became true, rendered at 10 Hz into the DOM. */
function RecordTimer({ active }: { active: boolean }) {
  const el = useRef<HTMLSpanElement>(null);
  useEffect(() => { if (!active) return; const t0 = performance.now(); const id = setInterval(() => { if (el.current) el.current.textContent = `${((performance.now() - t0) / 1000).toFixed(1)} s`; }, 100); return () => clearInterval(id); }, [active]);
  return active ? <span ref={el} className="record-timer">0.0 s</span> : null;
}

export type VoiceDisplay = 'iframe' | 'ready' | 'listening' | 'thinking' | 'speaking' | 'blocked' | 'nosound' | 'nodevice' | 'off';
export const VOICE_LABEL: Record<VoiceDisplay, string> = { iframe: 'Open in own tab', ready: 'Ready', listening: 'Listening', thinking: 'Thinking', speaking: 'Speaking', blocked: 'Mic blocked', nosound: 'No sound', nodevice: 'No microphone', off: 'Mic off' };

/** Bar meter driven by rAF straight into the DOM: no React renders per frame. */
export function LevelMeter({ mic, className = '' }: { mic: RefObject<MicCapture | null>; className?: string }) {
  const bar = useRef<HTMLSpanElement>(null);
  useEffect(() => { let raf = 0; const tick = () => { const l = mic.current?.level() ?? 0; if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, l * 1.6).toFixed(3)})`; raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf); }, [mic]);
  return <span className={`level-meter ${className}`} role="meter" aria-label="Microphone level"><span ref={bar}/></span>;
}

/** Live waveform canvas, reused buffer, drawn only while active. */
export function Waveform({ mic, active }: { mic: RefObject<MicCapture | null>; active: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current; const g = c?.getContext('2d'); if (!c || !g) return;
    const buf: Float32Array<ArrayBuffer> = new Float32Array(1024); let raf = 0;
    const color = getComputedStyle(c).color;
    const draw = () => {
      const w = c.width, h = c.height; g.clearRect(0, 0, w, h); g.strokeStyle = color; g.lineWidth = 2; g.beginPath();
      if (active) mic.current?.waveform(buf); else buf.fill(0);
      for (let i = 0; i < 64; i++) { const v = buf[i * 16] ?? 0; const x = (i / 63) * w, y = h / 2 + v * h * 1.4; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke(); if (active) raf = requestAnimationFrame(draw);
    };
    draw(); return () => cancelAnimationFrame(raf);
  }, [mic, active]);
  return <canvas ref={canvas} className="voice-wave" width={160} height={36} aria-hidden="true"/>;
}

export function VoiceModule({ mic, display, focusName, you, quiet, error, keyCap, onHoldStart, onHoldEnd, typing = false, compact = false }: { typing?: boolean; /** While a dialogue box is open: a small mic pill instead of the full panel. */ compact?: boolean; mic: RefObject<MicCapture | null>; display: VoiceDisplay; focusName?: string | undefined; you?: string; quiet: boolean; error?: string; keyCap: (k: string) => ReactNode; onHoldStart: () => void; onHoldEnd: () => void }) {
  const listening = display === 'listening';
  const problem = display === 'blocked' || display === 'iframe' || display === 'nodevice' || display === 'nosound';
  return <section className={`voice-module state-${display}${compact ? ' compact' : ''}`} aria-label="Talk to Elias" aria-live="polite">
    <button type="button" className="voice-mic" aria-label="Hold to talk to Elias" {...holdHandlers(onHoldStart, onHoldEnd)}>
      {problem ? <MicOff size={22}/> : <Mic size={22}/>}
    </button>
    <div className="voice-body">
      <div className="voice-top"><span className="voice-state">{VOICE_LABEL[display]}</span><span className="voice-key">{keyCap('V')}Hold to talk{typing && <><span className="voice-or">or</span>{keyCap('T')}Type</>}</span></div>
      {listening ? <div className="voice-live"><Waveform mic={mic} active/>{focusName && <span className="voice-focus">Asking about: <strong>{focusName}</strong></span>}</div>
        : display === 'thinking' ? <p className="voice-line">Elias is thinking…</p>
        : you ? <p className="voice-line">Sent to Elias.</p>
        : <p className="voice-line">{problem ? (display === 'blocked' ? 'Microphone blocked. Allow it in your browser’s address bar.' : display === 'nodevice' ? 'No microphone found. Plug one in to talk to Elias.' : 'We can’t hear you. Check your mic.') : 'Speak your theories out loud. Elias answers.'}</p>}
      {listening && quiet && <p className="voice-warn">We can’t hear you. Check your mic.</p>}
      {error && !listening && <p className="voice-warn">{error}</p>}
    </div>
  </section>;
}

export function DevicePicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  useEffect(() => { void MicCapture.devices().then(setDevices); }, [value]);
  return <label className="device-picker"><span>Input device</span><select value={value} onChange={e => onChange(e.target.value)} aria-label="Microphone input device">{devices.length === 0 && <option value="">Default microphone</option>}{devices.map((d, i) => <option key={d.deviceId || i} value={d.deviceId}>{d.label || `Microphone ${i + 1}`}</option>)}</select></label>;
}

type CheckProps = { mic: RefObject<MicCapture | null>; status: 'idle' | 'working' | 'quiet' | 'blocked' | 'nodevice' | 'unsupported' | 'iframe'; deviceLabel: string; deviceId: string; listening: boolean; thinking: boolean; transcript: string; reply: string; error: string; debug: VoiceDebug | null; keyCap: (k: string) => ReactNode;
  onAllow: () => void; onDevice: (id: string) => void; onHoldStart: () => void; onHoldEnd: () => void; onContinue: () => void;
  /** Play without a microphone: type to everyone instead. */
  onType?: (() => void) | undefined;
  /** Shown mid-game when the mic is missing, blocked or silent: there is no typing fallback, so the game waits here. */
  required?: boolean };
const CHECK_TEXT = { idle: 'Not tested yet', working: 'Working', quiet: 'No sound detected', blocked: 'Permission blocked', nodevice: 'No microphone found', unsupported: 'This browser can’t use a microphone', iframe: 'Microphone not allowed in this window' } as const;
export function MicCheck(p: CheckProps) {
  const ready = p.status === 'working' || p.status === 'quiet';
  return <section className="mic-check" data-menu aria-labelledby="mic-check-title">
    <span className="eyebrow">{p.required ? 'VOICE ONLY · MICROPHONE NEEDED' : 'BEFORE YOU START · MIC CHECK'}</span>
    <h2 id="mic-check-title">{p.required ? 'Microphone Needed' : 'You’ll Talk to Elias Out Loud'}</h2>
    <p>{p.required ? <>The characters hear you: you talk to Elias by holding <strong>V</strong>. Fix the microphone to carry on.</> : <>The game listens only while you hold <strong>V</strong> or the button below. Your voice is turned into text to answer you, and nothing is kept.</>}</p>
    <div className={`mic-status status-${p.status}`}><span className="status-dot" aria-hidden="true"/>{CHECK_TEXT[p.status]}</div>
    {!ready && p.status !== 'unsupported' && p.status !== 'iframe' && <Button variant="ghost" className="menu-row primary" autoFocus onClick={p.onAllow}><Mic/>Allow Microphone</Button>}
    {p.status === 'iframe' && <p className="mic-help"><strong>Open the game in its own tab to use the microphone.</strong> This preview window isn’t allowed to hear you. <a href={typeof window !== 'undefined' ? window.location.href : '/'} target="_blank" rel="noreferrer">Open in a new tab</a></p>}
    {p.status === 'blocked' && <p className="mic-help">Your browser blocked the microphone. Click the lock or camera icon in the address bar, set Microphone to Allow, then press Allow microphone.</p>}
    {p.status === 'nodevice' && <p className="mic-help">Plug in a microphone or headset, then press Allow microphone.</p>}
    {(p.required || p.status === 'quiet') && <ol className="mic-steps" aria-label="How to fix the microphone">
      <li><strong>Browser permission:</strong> click the lock or camera icon in the address bar and set Microphone to Allow.</li>
      <li><strong>Input device:</strong> pick the right microphone below or in your system sound settings, and check it isn’t muted.</li>
      <li><strong>Preview window:</strong> if the game is inside an editor or another page, open it in its own tab.</li>
    </ol>}
    {ready && <>
      <DevicePicker value={p.deviceId} onChange={p.onDevice}/>
      <p className="mic-device">Using: {p.deviceLabel}</p>
      <LevelMeter mic={p.mic}/>
      <div className="mic-test">
        <p>Test it: press and <strong>hold</strong> the button (or <strong>V</strong>), say <em>“Hello, Elias”</em>, then let go.</p>
        <button type="button" className={`menu-row hold-button ${p.listening ? 'held' : ''}`} aria-pressed={p.listening} {...holdHandlers(p.onHoldStart, p.onHoldEnd)}>{p.keyCap('V')}<Mic size={18}/>{p.listening ? <>Recording… let go to send <RecordTimer active/></> : p.thinking ? 'Listening to your recording…' : 'Hold to speak'}</button>
        {p.transcript && <p className="mic-you">Heard: “{p.transcript}”</p>}
        {p.error && !p.listening && !p.thinking && <p className="mic-help mic-fail" role="alert">{p.error}{p.debug?.seconds !== undefined && <> ({p.debug.seconds.toFixed(1)} s recorded)</>}</p>}
        {p.reply && !p.error && <p className="mic-reply"><span className="speaker-tag">Elias Crane</span> {p.reply}</p>}
      </div>
    </>}
    <div className="menu-list">
      <Button variant="ghost" className={`menu-row ${ready ? 'primary' : ''}`} onClick={p.onContinue} disabled={!ready}><ArrowRight/>{p.required ? 'Back to the Investigation' : 'Continue With Voice'}</Button>
      {p.onType && <Button variant="ghost" className="menu-row" onClick={p.onType}><Keyboard/>{p.required ? 'Type instead' : 'Skip: I’d rather type'}</Button>}
    </div>
  </section>;
}

export function MicDebug({ debug, state }: { debug: VoiceDebug | null; state: string }) {
  const row = (k: string, v: ReactNode) => <div><dt>{k}</dt><dd>{v ?? '—'}</dd></div>;
  return <dl className="mic-debug" aria-label="Microphone debug readout">
    {row('Mic state', state)}
    {row('Last result', debug?.outcome)}
    {row('Duration', debug?.seconds !== undefined ? `${debug.seconds.toFixed(2)} s` : undefined)}
    {row('Mic sample rate', debug?.inputRate ? `${debug.inputRate} Hz → sent ${debug.sentRate} Hz` : undefined)}
    {row('Peak level', debug?.peak !== undefined ? debug.peak.toFixed(3) : undefined)}
    {row('Bytes sent', debug?.bytes ? debug.bytes.toLocaleString() : undefined)}
    {row('Audio engine', debug?.contextState)}
    {row('Speech-to-text', debug?.sttStatus !== undefined ? `${debug.sttStatus}${debug.serverSeconds !== undefined ? ` · server heard ${debug.serverSeconds.toFixed(2)} s @ ${debug.serverRate} Hz` : ''}` : undefined)}
    {row('Transcript', debug?.transcript !== undefined ? (debug.transcript ? `“${debug.transcript}”` : '(empty)') : undefined)}
    {debug?.message && row('Message', debug.message)}
  </dl>;
}

export function MicSettings({ mic, deviceId, deviceLabel, status, onDevice, onRetest, keyCap, debug, typing = false }: { typing?: boolean; mic: RefObject<MicCapture | null>; deviceId: string; deviceLabel: string; status: string; onDevice: (id: string) => void; onRetest: () => void; keyCap: (k: string) => ReactNode; debug: VoiceDebug | null }) {
  const [showDebug, setShowDebug] = useState(false);
  return <section className="mic-settings" aria-label="Microphone">
    <h3>Microphone</h3>
    <DevicePicker value={deviceId} onChange={onDevice}/>
    <p className="mic-device">{status === 'ready' ? `Using: ${deviceLabel}` : 'Microphone not connected'}</p>
    <LevelMeter mic={mic}/>
    <div className="settings-controls"><span>{keyCap('V')}Hold to talk</span>{typing && <span>{keyCap('T')}Type instead</span>}</div>
    <Button variant="ghost" className="menu-row" onClick={onRetest}><RotateCcw/>Re-Test Microphone</Button>
    <label className="toggle-row"><input type="checkbox" checked={showDebug} onChange={e => setShowDebug(e.target.checked)}/> Show microphone debug info</label>
    {showDebug && <MicDebug debug={debug} state={status}/>}
  </section>;
}

/** The player's spoken line: a large YOU tag, a bold waveform and the words, on the left, opposite Crane's subtitle. */
export function PlayerLine({ text, live = false }: { text: string; live?: boolean }) {
  return <section className={`player-line ${live ? 'live' : ''}`} aria-live="polite">
    <div className="player-line-head"><span className="you-tag">You</span><span className="you-wave" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ animationDelay: `${i * -.07}s` }}/>)}</span></div>
    <p>“{text}”</p>
  </section>;
}

/** Typed alternative to push-to-talk: same destination (Elias, the caller, the spell or the accusation). */
export function TypeBar({ label, placeholder, onSend, onCancel, autoFocus = true, busy = false, className = '' }: { label: string; placeholder: string; onSend: (text: string) => boolean; onCancel?: () => void; autoFocus?: boolean; busy?: boolean; className?: string }) {
  const [text, setText] = useState('');
  return <form className={`type-bar ${className}`} onSubmit={e => { e.preventDefault(); if (text.trim() && onSend(text)) setText(''); }} onClick={e => e.stopPropagation()}>
    <label htmlFor="type-bar-input">{label}</label>
    <div className="type-bar-row">
      <input id="type-bar-input" autoFocus={autoFocus} maxLength={300} value={text} placeholder={placeholder} autoComplete="off" onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Escape' && onCancel) { e.preventDefault(); e.stopPropagation(); onCancel(); } }}/>
      <Button type="submit" variant="deco" disabled={!text.trim() || busy}><Send/>Send</Button>
      {onCancel && <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>}
    </div>
  </form>;
}
