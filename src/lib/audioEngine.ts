/** The single browser audio graph shared by music, effects, microphone capture and Crane's voice. */
export type SharedAudioGraph = {
  context: AudioContext;
  master: GainNode;
  voice: GainNode;
  analyser: AnalyserNode;
};

let graph: SharedAudioGraph | null = null;
let voiceLevel = 1;
const mediaSources = new WeakMap<HTMLAudioElement, MediaElementAudioSourceNode>();

/** Called only from browser handlers/playback; never at module scope (SSR has no AudioContext). */
export function sharedAudioGraph(): SharedAudioGraph {
  if (graph && graph.context.state !== 'closed') return graph;
  const context = new AudioContext({ latencyHint: 'interactive' });
  const master = context.createGain(); master.gain.value = 0.51;
  const voice = context.createGain(); voice.gain.value = voiceLevel; voice.connect(master);
  const limiter = context.createDynamicsCompressor(); limiter.threshold.value = -10; limiter.knee.value = 8; limiter.ratio.value = 12; limiter.attack.value = 0.003; limiter.release.value = 0.18;
  const analyser = context.createAnalyser(); analyser.fftSize = 2048;
  master.connect(limiter); limiter.connect(analyser); analyser.connect(context.destination);
  graph = { context, master, voice, analyser };
  return graph;
}

/** Idempotent and safe on every pointer/key gesture, pointer-lock change and V press. */
export function resumeSharedAudio(): SharedAudioGraph {
  const next = sharedAudioGraph();
  if (next.context.state !== 'running' && next.context.state !== 'closed') void next.context.resume().catch(() => {});
  return next;
}

/** Telephone line: a 1930s handset band (about 300-3400 Hz) with a little carbon-mic crunch, feeding the voice bus. */
let phoneBus: { context: AudioContext; input: GainNode; crackle: GainNode } | null = null;
export const PHONE_BAND = { low: 320, high: 3200 } as const;
function phoneLine(next: SharedAudioGraph) {
  if (phoneBus?.context === next.context) return phoneBus;
  const ctx = next.context;
  const input = ctx.createGain(); input.gain.value = 1.35;
  const high = ctx.createBiquadFilter(); high.type = 'highpass'; high.frequency.value = PHONE_BAND.low; high.Q.value = .9;
  const high2 = ctx.createBiquadFilter(); high2.type = 'highpass'; high2.frequency.value = PHONE_BAND.low; high2.Q.value = .6;
  const low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = PHONE_BAND.high; low.Q.value = .9;
  const low2 = ctx.createBiquadFilter(); low2.type = 'lowpass'; low2.frequency.value = PHONE_BAND.high; low2.Q.value = .6;
  const presence = ctx.createBiquadFilter(); presence.type = 'peaking'; presence.frequency.value = 1700; presence.Q.value = 1.1; presence.gain.value = 6;
  const crunch = ctx.createWaveShaper(); const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) { const x = i / (curve.length - 1) * 2 - 1; curve[i] = Math.tanh(x * 2.2) / Math.tanh(2.2); }
  crunch.curve = curve; crunch.oversample = '2x';
  const out = ctx.createGain(); out.gain.value = .8;
  input.connect(high); high.connect(high2); high2.connect(presence); presence.connect(crunch); crunch.connect(low); low.connect(low2); low2.connect(out); out.connect(next.voice);
  // Faint line hiss with random crackle pops, only while a call is connected.
  const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * .25 + (Math.random() < .0004 ? (Math.random() * 2 - 1) * 3 : 0);
  const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
  const band = ctx.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 1800; band.Q.value = .7;
  const crackle = ctx.createGain(); crackle.gain.value = 0;
  noise.connect(band); band.connect(crackle); crackle.connect(next.voice); noise.start();
  phoneBus = { context: ctx, input, crackle };
  return phoneBus;
}
/** Line noise on/off for the length of a phone call. */
export function setPhoneLine(on: boolean): void {
  const next = resumeSharedAudio(); const line = phoneLine(next);
  line.crackle.gain.setTargetAtTime(on ? .045 : 0, next.context.currentTime, .08);
}

/** Route an HTMLAudioElement through the shared voice bus (or the telephone line), including streamed MediaSource audio. */
export function connectVoiceElement(audio: HTMLAudioElement, phone = false): void {
  const next = resumeSharedAudio();
  if (!mediaSources.has(audio)) mediaSources.set(audio, next.context.createMediaElementSource(audio));
  mediaSources.get(audio)?.connect(phone ? phoneLine(next).input : next.voice);
  audio.volume = 1;
}

export function setVoiceBusVolume(value: number): void {
  voiceLevel = Math.max(0, Math.min(1, value));
  if (!graph) return;
  const t = graph.context.currentTime;
  graph.voice.gain.setTargetAtTime(voiceLevel, t, 0.04);
}

export function closeSharedAudio(context: AudioContext): void {
  if (graph?.context !== context) return;
  graph = null;
  void context.close().catch(() => {});
}
