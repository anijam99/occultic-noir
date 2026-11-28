import { CHARACTERS, type CharacterId } from './characters';
import type { CallMood, TalkPipeline } from '@/hooks/useCraneVoice';

/** The interrogation meter on a phone call: the suspect's stress and trust (0-5) from the server, the mood word, any
 * evidence just put to them, and which Inworld pieces answered the last turn. Empty until the first question. */
export function CallMeter({who,data}:{who:CharacterId;data:{mood?:CallMood;pipeline?:TalkPipeline}|null}){
 const m=data?.mood,p=data?.pipeline,sec=(ms?:number)=>ms===undefined?'':` ${(ms/1000).toFixed(1)} s`;
 const bar=(label:string,v:number,cls:string)=><div className={`meter-row ${cls}`}><span>{label}</span><div className="meter-track" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={5} aria-valuenow={v}>{[1,2,3,4,5].map(i=><i key={i} className={i<=v?'on':''}/>)}</div><b>{v}/5</b></div>;
 return <div className="call-meter" aria-live="polite"><div className="meter-head"><span className="eyebrow">INTERROGATION</span>{m&&<span className={`mood-chip mood-${m.mood}`}>{m.mood}</span>}</div>
  {m?<>{bar('Stress',m.stress,'stress')}{bar('Trust',m.trust,'trust')}{m.confrontedTitle&&<p className="meter-note">Confronted with: {m.confrontedTitle}</p>}</>:<p className="meter-note">Ask a question. Press them, or put evidence to them, and watch the stress rise.</p>}
  <p className="meter-pipe">{p?<>{p.stt}{sec(p.sttMs)} → {p.llm}{sec(p.llmMs)} → Inworld TTS-2 · {CHARACTERS[who].voiceId}</>:<>Inworld STT → Inworld Router → Inworld TTS-2 · {CHARACTERS[who].voiceId}</>}</p></div>;
}
