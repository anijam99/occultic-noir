import { FLOW, type PitchCallout } from './pitch';

/** Technical Demo: the conversation loop as a ring (you → STT → LLM → TTS-2 → you). The arc into the active step
 * fills with a soft glow and the active node pulses; a "wire" card shows that step's simplified request and response. */
const C = 200, R = 140, GAP = 21, N = FLOW.length, STEP = 360 / N;
const at = (deg: number): [number, number] => { const a = deg * Math.PI / 180; return [C + R * Math.cos(a), C + R * Math.sin(a)]; };
const angle = (i: number) => -90 + i * STEP;
/** Arc from node `from` clockwise to the next node, trimmed to the node edges. */
function arc(from: number) {
  const a1 = angle(from) + GAP, a2 = angle(from + 1) - GAP;
  const [x1, y1] = at(a1), [x2, y2] = at(a2);
  return `M${x1.toFixed(1)} ${y1.toFixed(1)}A${R} ${R} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}
const SHORT: Record<string, string> = { speak: 'YOU', stt: 'STT', llm: 'LLM', tts: 'TTS-2' };

export function TechLoop({ step, voice }: { step: PitchCallout; voice: string }) {
  if (step.focus) return <div className="tech-stage tech-focus" aria-label="Looking at an object">
    <header className="tech-head"><strong key={step.from}>{step.title}</strong><p key={`c${step.from}`}>{step.caption}</p></header>
    <div className="focus-demo" key={`f${step.from}`}><div className="interact-tag"><span>{step.focus.name}</span></div><ul>{step.focus.actions.map(([k, v], i) => <li key={k} className={`interact-row ${i === 0 ? 'active' : ''}`}><span className="key-cap"><kbd>{k}</kbd></span>{v}</li>)}</ul></div>
  </div>;
  const active = FLOW.findIndex(n => n.id === step.stage);
  return <div className="tech-stage" aria-label="How one spoken question travels through the game">
    <header className="tech-head"><strong key={step.from}>{step.title}</strong><p key={`c${step.from}`}>{step.caption}</p></header>
    <div className="tech-row">
      <svg className="tech-ring" viewBox="-150 -30 700 470" role="img" aria-label="Conversation loop">
        {FLOW.map((_, i) => { const into = (i + 1) % N; const hot = step.loop || into === active;
          return <g key={i}><path d={arc(i)} className="tech-arc"/>{hot && <path key={`${step.from}-${i}`} d={arc(i)} pathLength={1} className="tech-arc-fill"/>}</g>; })}
        {FLOW.map((n, i) => { const [x, y] = at(angle(i)); const cos = Math.cos(angle(i) * Math.PI / 180), side = cos > .3 ? 'start' : cos < -.3 ? 'end' : 'middle';
          const [lx, ly] = [x + (side === 'middle' ? 0 : Math.sign(cos) * 50), side === 'middle' ? y + (y < C ? -52 : 60) : y];
          return <g key={n.id} className={`tech-node ${i === active ? 'on' : ''}`}>{i === active && <circle cx={x} cy={y} r="40" className="tech-pulse"/>}<circle cx={x} cy={y} r="40"/><text x={x} y={y + 6} textAnchor="middle" className="tech-node-label">{SHORT[n.id]}</text><text x={lx} y={ly + 5} textAnchor={side} className="tech-node-sub">{n.sub}</text></g>; })}
      </svg>
      <pre className="tech-wire" key={`w${step.from}`}>{step.wire.map(l => l.replace('{voice}', voice)).join('\n')}</pre>
    </div>
  </div>;
}
