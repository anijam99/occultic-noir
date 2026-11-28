import rainAsset from '@/assets/rain-window-soft.ogg.asset.json';
import thunderAsset from '@/assets/distant-thunder.ogg.asset.json';
import music from '@/assets/night_on_the_docks.mp3.asset.json';
import { closeSharedAudio, resumeSharedAudio, sharedAudioGraph } from '@/lib/audioEngine';
import paperAsset from '@/assets/audio/paper.ogg.asset.json';
import bookOpenAsset from '@/assets/audio/book-open.ogg.asset.json';
import bookCloseAsset from '@/assets/audio/book-close.ogg.asset.json';
import bookThumpAsset from '@/assets/audio/book-thump.ogg.asset.json';
import clothAsset from '@/assets/audio/cloth.ogg.asset.json';
import creakAsset from '@/assets/audio/creak.ogg.asset.json';
import doorOpenAsset from '@/assets/audio/door-open.ogg.asset.json';
import doorCloseAsset from '@/assets/audio/door-close.ogg.asset.json';
import brassAsset from '@/assets/audio/brass-click.ogg.asset.json';
import latchAsset from '@/assets/audio/metal-latch.ogg.asset.json';
import drawerAsset from '@/assets/audio/drawer.ogg.asset.json';
import bellAsset from '@/assets/audio/evidence-bell.ogg.asset.json';
import thudAsset from '@/assets/audio/denied-thud.ogg.asset.json';
import hoverAsset from '@/assets/audio/ui-hover.ogg.asset.json';
import tickAsset from '@/assets/audio/ui-tick.ogg.asset.json';
import selectAsset from '@/assets/audio/ui-select.ogg.asset.json';
import backAsset from '@/assets/audio/ui-back.ogg.asset.json';
import micOpenAsset from '@/assets/audio/mic-open.ogg.asset.json';
import micCloseAsset from '@/assets/audio/mic-close.ogg.asset.json';
import wood0 from '@/assets/audio/footstep-wood-0.ogg.asset.json';
import wood1 from '@/assets/audio/footstep-wood-1.ogg.asset.json';
import wood2 from '@/assets/audio/footstep-wood-2.ogg.asset.json';
import wood3 from '@/assets/audio/footstep-wood-3.ogg.asset.json';
import wood4 from '@/assets/audio/footstep-wood-4.ogg.asset.json';
import rug0 from '@/assets/audio/footstep-rug-0.ogg.asset.json';
import rug1 from '@/assets/audio/footstep-rug-1.ogg.asset.json';
import rug2 from '@/assets/audio/footstep-rug-2.ogg.asset.json';
import rug3 from '@/assets/audio/footstep-rug-3.ogg.asset.json';
import rug4 from '@/assets/audio/footstep-rug-4.ogg.asset.json';

/** Music/ambience loop: decoded buffer, silence trimmed, two instances crossfaded at the loop point. */
export const LOOP_CROSSFADE = 2.5;
export const MUSIC_FADE = 1;
export const DUCK_LEVEL = 0.6;
export const DEFAULT_SFX_VOLUME = 0.8;
/** Rain against the glass, heard from inside: heavily muffled. */
export const RAIN_LOWPASS = 1100;
/** Everything else outside the window (thunder) is heard through the glass too. */
export const OUTSIDE_LOWPASS = 700;
export const RAIN_REDUCTION = 10 ** (-6 / 20);
/** Default Rain/ambience slider position (linear). */
export const DEFAULT_AMBIENCE_VOLUME = .28;
/** Measured mean loudness of the source loops (ffmpeg volumedetect). */
export const MUSIC_SOURCE_DB = -26.7; export const RAIN_SOURCE_DB = -20.8;
/** Music bus gain at the default 80% music slider. */
export const musicBusGain = (music: number, record = false) => (record ? .14 : .34) * music * music;
/** Music sits this many dB above rain at default settings. */
export const MUSIC_OVER_RAIN_DB = 22;
const db = (g: number) => 20 * Math.log10(g);
/** Fixed rain gain chosen so that, at default sliders, rain plays MUSIC_OVER_RAIN_DB below music. */
export const RAIN_BASE_GAIN = 10 ** ((MUSIC_SOURCE_DB + db(musicBusGain(.8)) - MUSIC_OVER_RAIN_DB - RAIN_SOURCE_DB - db(DEFAULT_AMBIENCE_VOLUME)) / 20);
export const RAIN_SPEECH_DUCK = .35;
export const THUNDER_MIN_SECONDS = 60;
export const THUNDER_MAX_SECONDS = 120;
export const nextThunderDelay = (random = Math.random()) => THUNDER_MIN_SECONDS + random * (THUNDER_MAX_SECONDS - THUNDER_MIN_SECONDS);
export const WALK_STRIDE = 0.72;
export const RUN_STRIDE = 0.58;
export const footstepStride = (running: boolean) => running ? RUN_STRIDE : WALK_STRIDE;
export const floorSurface = (x: number, z: number): 'wood' | 'rug' => x >= -5 && x <= -1.2 && z >= -1.5 && z <= 1.9 ? 'rug' : 'wood';
export function trimSilence(data: Float32Array, rate: number, threshold = 0.004): [number, number] {
  let start = 0, end = data.length - 1;
  while (start < end && Math.abs(data[start] ?? 0) < threshold) start++;
  while (end > start && Math.abs(data[end] ?? 0) < threshold) end--;
  return [start / rate, (end + 1) / rate];
}
class CrossfadeLoop {
  private timer: ReturnType<typeof setTimeout> | null = null; private live: AudioBufferSourceNode[] = []; private stopped = true;
  constructor(private ctx: AudioContext, private buffer: AudioBuffer, private out: AudioNode, private fade = LOOP_CROSSFADE) {}
  start() { if (!this.stopped) return; this.stopped = false; const [a, b] = trimSilence(this.buffer.getChannelData(0), this.buffer.sampleRate); this.play(this.ctx.currentTime + .05, a, b, false); }
  private play(when: number, a: number, b: number, fadeIn: boolean) {
    if (this.stopped) return;
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain(); src.buffer = this.buffer; src.connect(g); g.connect(this.out);
    const dur = b - a, fade = Math.min(this.fade, dur / 3);
    g.gain.setValueAtTime(fadeIn ? 0 : 1, when); if (fadeIn) g.gain.linearRampToValueAtTime(1, when + fade);
    g.gain.setValueAtTime(1, when + dur - fade); g.gain.linearRampToValueAtTime(0, when + dur);
    src.start(when, a, dur); this.live.push(src); src.onended = () => { this.live = this.live.filter(s => s !== src); g.disconnect(); };
    const next = when + dur - fade; this.timer = setTimeout(() => this.play(next, a, b, true), Math.max(0, (next - this.ctx.currentTime - 1) * 1000));
  }
  stop() { this.stopped = true; if (this.timer) clearTimeout(this.timer); this.live.forEach(s => { try { s.stop(); } catch { /* already stopped */ } }); this.live = []; }
}

const samples = {
  paper: paperAsset.url, bookOpen: bookOpenAsset.url, bookClose: bookCloseAsset.url, bookThump: bookThumpAsset.url,
  cloth: clothAsset.url, creak: creakAsset.url, doorOpen: doorOpenAsset.url, doorClose: doorCloseAsset.url,
  brass: brassAsset.url, latch: latchAsset.url, drawer: drawerAsset.url, bell: bellAsset.url, thud: thudAsset.url,
  hover: hoverAsset.url, tick: tickAsset.url, select: selectAsset.url, back: backAsset.url, micOpen: micOpenAsset.url, micClose: micCloseAsset.url,
  thunder: thunderAsset.url,
  wood0: wood0.url, wood1: wood1.url, wood2: wood2.url, wood3: wood3.url, wood4: wood4.url,
  rug0: rug0.url, rug1: rug1.url, rug2: rug2.url, rug3: rug3.url, rug4: rug4.url,
} as const;
export type Sample = keyof typeof samples;
const WOOD: Sample[] = ['wood0', 'wood1', 'wood2', 'wood3', 'wood4'];
const RUG: Sample[] = ['rug0', 'rug1', 'rug2', 'rug3', 'rug4'];

/** Object-specific foley; the Game reports the object, the mixer chooses its sound. */
export function objectSample(id: string): Sample {
  if (['letters', 'books', 'lore', 'newspapers', 'portrait', 'ribbon', 'train', 'pawn', 'mirror'].includes(id)) return 'paper';
  if (['study', 'door', 'lockbox', 'clock', 'cabinet'].includes(id)) return 'brass';
  if (['desk', 'nightstand', 'wardrobe', 'record', 'icebox'].includes(id)) return 'drawer';
  if (['coat', 'fedora', 'bed', 'chair', 'drag'].includes(id)) return 'cloth';
  if (id === 'telephone') return 'bookThump';
  if (id === 'typewriter') return 'tick';
  if (id === 'body') return 'cloth';
  return 'brass';
}

/** Footsteps sit well under the music: about half their earlier level (−6 dB). */
export const FOOTSTEP_GAIN = .44;
export type Sfx = 'focus' | 'inspect' | 'evidence' | 'objective' | 'hover' | 'select' | 'back' | 'bookOpen' | 'bookClose' | 'denied' | 'micOpen' | 'micClose' | 'error' | 'doorOpen' | 'doorClose' | 'notification' | 'sting' | 'whoosh' | 'ring' | 'pickup' | 'hangup' | 'sealBreak';
type Settings = { volume: number; muted: boolean; record: boolean; music: number; sfx: number; ambience: number };

export class NoirAudio {
 private context: AudioContext | null = null;
 private master: GainNode | null = null; private sfxBus: GainNode | null = null; private musicBus: GainNode | null = null; private musicFade: GainNode | null = null; private duckGain: GainNode | null = null; private ambience: GainNode | null = null; private ambienceDuck: GainNode | null = null;
 private drone: GainNode | null = null; private jazz: GainNode | null = null; private analyser: AnalyserNode | null = null; private sfxAnalyser: AnalyserNode | null = null; private reverb: ConvolverNode | null = null;
 private loops: CrossfadeLoop[] = []; private musicReady = false; private musicOn = true;
 private shimmer: { stop: () => void } | null = null; private heartbeatTimer: ReturnType<typeof setInterval> | null = null; private heartbeatMs = 0; private clockTimer: ReturnType<typeof setInterval> | null = null; private clockMs = 0; private clockTock = false; private thunderTimer: ReturnType<typeof setTimeout> | null = null;
 private buffers = new Map<Sample, AudioBuffer>(); private sampleJobs = new Map<Sample, Promise<AudioBuffer | null>>(); private activeSamples = 0;
 private settings: Settings = { volume: .6, muted: false, record: false, music: .8, sfx: DEFAULT_SFX_VOLUME, ambience: DEFAULT_AMBIENCE_VOLUME };
 private meterBuf = new Float32Array(2048); private lastEffect = 'none'; private lastEffectAt = 0;
 start() {
  const graph = resumeSharedAudio(); const ctx = graph.context;
  if (this.context === ctx) return;
  this.context = ctx; this.master = graph.master; this.analyser = graph.analyser;
  this.sfxBus = ctx.createGain(); this.sfxBus.connect(graph.master); this.sfxAnalyser = ctx.createAnalyser(); this.sfxAnalyser.fftSize = 2048; this.sfxBus.connect(this.sfxAnalyser);
  this.reverb = ctx.createConvolver(); this.reverb.buffer = impulse(ctx, 2.6); const wet = ctx.createGain(); wet.gain.value = .42; this.reverb.connect(wet); wet.connect(this.sfxBus);
  this.ambience = ctx.createGain(); this.ambience.gain.value = 0; this.ambienceDuck = ctx.createGain(); this.ambience.connect(this.ambienceDuck); this.ambienceDuck.connect(graph.master);
  this.musicBus = ctx.createGain(); this.musicFade = ctx.createGain(); this.musicFade.gain.value = 0; this.duckGain = ctx.createGain();
  this.musicBus.connect(this.musicFade); this.musicFade.connect(this.duckGain); this.duckGain.connect(graph.master);
  this.drone = ctx.createGain(); this.drone.gain.value = .022; this.drone.connect(graph.master);
  [55, 55.4, 82.41].forEach(f => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(this.drone as GainNode); o.start(); });
  this.jazz = ctx.createGain(); this.jazz.gain.value = 0; this.jazz.connect(graph.master);
  [130.81, 155.56, 196, 233.08].forEach((f, i) => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; const g = ctx.createGain(); g.gain.value = .08 / (i + 1); o.connect(g); g.connect(this.jazz as GainNode); o.start(); });
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = RAIN_LOWPASS; const rainGain = ctx.createGain(); rainGain.gain.value = RAIN_BASE_GAIN; filter.connect(rainGain); rainGain.connect(this.ambience);
  this.applySettings(); Object.keys(samples).forEach(k => { void this.loadSample(k as Sample); });
  void this.loadLoop(rainAsset.url, filter).then(() => this.applySettings()); this.scheduleThunder();

  void this.loadLoop(music.url, this.musicBus).then(() => { this.musicReady = true; this.fadeMusic(this.musicOn); });
 }
 private async loadLoop(url: string, out: AudioNode) {
  const ctx = this.context; if (!ctx) return;
  try { const buf = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer()); if (ctx.state === 'closed') return; const loop = new CrossfadeLoop(ctx, buf, out); loop.start(); this.loops.push(loop); } catch { /* audio stays optional */ }
 }
 private loadSample(name: Sample): Promise<AudioBuffer | null> {
  const hit = this.buffers.get(name); if (hit) return Promise.resolve(hit);
  const pending = this.sampleJobs.get(name); if (pending) return pending;
  const ctx = this.context; if (!ctx) return Promise.resolve(null);
  const job = fetch(samples[name]).then(r => { if (!r.ok) throw new Error('sample unavailable'); return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)).then(b => { this.buffers.set(name, b); return b; }).catch(() => null).finally(() => this.sampleJobs.delete(name));
  this.sampleJobs.set(name, job); return job;
 }
 private sample(name: Sample, gain = .7, rate = 1, delay = 0, wet = 0) {
  const ctx = this.context, out = this.sfxBus; if (!ctx || !out || ctx.state === 'closed') return;
  const emit = (buffer: AudioBuffer | null) => {
   if (!buffer || ctx.state === 'closed' || this.activeSamples >= 24) return;
   const t = ctx.currentTime + delay, src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = buffer; src.playbackRate.value = rate;
   g.gain.setValueAtTime(gain, t); src.connect(g); g.connect(out); this.activeSamples++;
   if (wet && this.reverb) { const w = ctx.createGain(); w.gain.value = wet; g.connect(w); w.connect(this.reverb); src.onended = () => { this.activeSamples--; src.disconnect(); g.disconnect(); w.disconnect(); }; }
   else src.onended = () => { this.activeSamples--; src.disconnect(); g.disconnect(); };
   src.start(t);
  };
  const hit = this.buffers.get(name); if (hit) emit(hit); else void this.loadSample(name).then(emit);
 }
 /** A short mark makes browser tests able to associate a signal with the requested effect. */
 private mark(name: string) { this.lastEffect = name; this.lastEffectAt = this.context?.currentTime ?? 0; }
 fadeMusic(on: boolean) { const ctx = this.context; if (!ctx || !this.musicFade) return; this.musicOn = on; this.musicFade.gain.cancelScheduledValues(ctx.currentTime); this.musicFade.gain.setTargetAtTime(on && this.musicReady ? 1 : 0, ctx.currentTime, MUSIC_FADE / 3); }
 duck(on: boolean) { const ctx = this.context; if (ctx) { this.duckGain?.gain.setTargetAtTime(on ? DUCK_LEVEL : 1, ctx.currentTime, .25); this.ambienceDuck?.gain.setTargetAtTime(on ? RAIN_SPEECH_DUCK : 1, ctx.currentTime, .25); } }
 configure(volume: number, muted: boolean, record: boolean, musicVolume = .8, sfxVolume = DEFAULT_SFX_VOLUME, ambienceVolume = DEFAULT_AMBIENCE_VOLUME) {
  this.settings = { volume, muted, record, music: musicVolume, sfx: sfxVolume, ambience: ambienceVolume }; this.applySettings();
 }
 private applySettings() {
  const ctx = this.context; if (!ctx) return; const t = ctx.currentTime, s = this.settings;
  this.master?.gain.setTargetAtTime(s.muted ? 0 : s.volume * .85, t, .08);
  this.jazz?.gain.setTargetAtTime(s.record ? .18 : 0, t, .5);
  this.musicBus?.gain.setTargetAtTime(musicBusGain(s.music, s.record), t, .8);
  this.sfxBus?.gain.setTargetAtTime(s.sfx * 1.15, t, .06);
  this.ambience?.gain.setTargetAtTime(s.ambience, t, .3);
 }
 proximity(near: boolean) { if (this.context) this.drone?.gain.setTargetAtTime(near ? .065 : .022, this.context.currentTime, .8); }
 /** Scheduling while resume() settles is valid: the context starts them when the gesture unlocks it. */
 private live() { const ctx = this.context; return ctx && this.sfxBus && ctx.state !== 'closed' ? ctx : null; }
 private tone(frequency: number, duration: number, gain: number, type: OscillatorType = 'sine', end = frequency * .6, delay = 0, wet = false) {
  const ctx = this.live(); if (!ctx || !this.sfxBus) return; const t = ctx.currentTime + delay; const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type;
  o.frequency.setValueAtTime(frequency, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, end), t + duration);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + Math.min(.012, duration / 4)); g.gain.exponentialRampToValueAtTime(.0001, t + duration);
  o.connect(g); g.connect(this.sfxBus); if (wet && this.reverb) g.connect(this.reverb); o.start(t); o.stop(t + duration + .02);
 }
 private noise(duration: number, gain: number, freq: number, q = 1, type: BiquadFilterType = 'bandpass', delay = 0, wet = false) {
  const ctx = this.live(); if (!ctx || !this.sfxBus) return; const t = ctx.currentTime + delay; const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx);
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = ctx.createGain();
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + Math.min(.04, duration / 4)); g.gain.exponentialRampToValueAtTime(.0001, t + duration); src.connect(f); f.connect(g); g.connect(this.sfxBus); if (wet && this.reverb) g.connect(this.reverb); src.start(t, Math.random(), duration + .05);
 }
 sfx(name: Sfx) {
  this.mark(name);
  switch (name) {
   case 'focus': this.sample('hover', .55, 1.35); this.tone(1500, .07, .055, 'triangle', 1800); break;
   case 'hover': this.sample('hover', .38, 1.15); break;
   case 'select': this.sample('select', .62); this.tone(980, .09, .07, 'triangle', 1320); break;
   case 'back': this.sample('back', .65); break;
   case 'inspect': this.sample('paper', .8); this.sample('brass', .42, 1, .05); break;
   case 'evidence': this.sample('bell', .78, 1, 0, .35); [659, 988, 1319].forEach((f, i) => this.tone(f, .8, .11, 'sine', f, i * .07, true)); this.tone(105, .5, .2, 'triangle', 58); break;
   case 'objective': this.sample('bell', .48, 1.25, 0, .25); this.tone(523, .3, .09, 'triangle', 523); this.tone(784, .4, .08, 'triangle', 784, .1, true); break;
   case 'notification': this.sample('tick', .55); this.tone(1046, .16, .065, 'sine', 1318); break;
   case 'bookOpen': this.sample('bookOpen', .8); this.sample('paper', .55, 1, .08); this.sample('bookThump', .4, .9, .02); break;
   case 'bookClose': this.sample('bookClose', .82); this.sample('bookThump', .65, .85, .06); break;
   case 'denied': this.sample('thud', .9); this.sample('latch', .65, .8); this.tone(110, .3, .2, 'triangle', 62); break;
   case 'micOpen': this.sample('micOpen', .72); this.tone(900, .08, .08, 'sine', 1400); break;
   case 'micClose': this.sample('micClose', .72); this.tone(1300, .08, .07, 'sine', 800); break;
   case 'error': this.sample('latch', .55, .75); this.tone(330, .22, .1, 'square', 220); this.tone(260, .26, .09, 'square', 180, .14); break;
   case 'doorOpen': this.sample('doorOpen', .82); this.sample('creak', .48, 1, .08); break;
   case 'doorClose': this.sample('doorClose', .82); this.sample('latch', .42, 1, .18); break;
   // Hard cinematic hit: sub drop, thud, noise crack and a dissonant cluster tail.
   case 'sting': this.sample('thud', .95, .72); this.tone(62, 1.3, .34, 'sawtooth', 34); this.noise(.45, .28, 1600, .7, 'bandpass', 0, true); [233, 247, 349].forEach(f => this.tone(f, 1.2, .06, 'triangle', f * .97, 0, true)); break;
   case 'whoosh': this.whoosh(); break;
   // 1930s telephone bell: a fast two-tone trill, about one second.
   case 'ring': for (let i = 0; i < 18; i++) this.tone(i % 2 ? 1180 : 960, .05, .085, 'square', i % 2 ? 1150 : 940, i * .052); break;
   case 'pickup': this.sample('latch', .6, 1.25); this.noise(.12, .08, 2400, 1.2, 'bandpass', .04); break;
   case 'hangup': this.sample('latch', .75, .9); this.sample('thud', .35, 1.4, .02); this.tone(480, .25, .03, 'sine', 480, .12); break;
   // The Warden's Seal shattering: a glassy crack, a bell and a rising chord.
   case 'sealBreak': this.noise(.9, .32, 5200, .6, 'highpass', 0, true); this.sample('bell', .7, 1.2, 0, .6); [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 1.6, .09, 'sine', f * 1.5, i * .06, true)); break;
  }
 }
 inspectObject(id: string) {
  this.mark(`inspect:${id}`); const kind = objectSample(id); this.sample(kind, .85);
  if (id === 'typewriter') { this.sample('tick', .65, 1.12, .07); this.sample('brass', .38, 1.4, .14); }
  else if (id === 'telephone') { this.sample('brass', .5, .8, .04); this.sample('cloth', .42, 1, .1); }
  else if (kind === 'drawer') { this.sample('creak', .38, 1.45, .03); this.sample('brass', .32, 1, .12); }
  else if (kind === 'brass') this.sample('latch', .52, 1, .07);
 }
 thinking(on: boolean) {
  const ctx = this.live(); if (!on) { this.shimmer?.stop(); this.shimmer = null; return; } if (!ctx || this.shimmer || !this.sfxBus) return;
  const g = ctx.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(.045, ctx.currentTime, .2); g.connect(this.sfxBus); if (this.reverb) g.connect(this.reverb);
  const lfo = ctx.createOscillator(); lfo.frequency.value = 5; const lg = ctx.createGain(); lg.gain.value = .018; lfo.connect(lg); lg.connect(g.gain);
  const os = [1046, 1318, 1568].map(f => { const o = ctx.createOscillator(); o.frequency.value = f; o.connect(g); o.start(); return o; }); lfo.start();
  this.shimmer = { stop: () => { g.gain.setTargetAtTime(0, ctx.currentTime, .15); setTimeout(() => { os.forEach(o => o.stop()); lfo.stop(); g.disconnect(); }, 600); } };
 }
 private scheduleThunder() { if (this.thunderTimer) return; this.thunderTimer = setTimeout(() => { this.thunderTimer = null; this.playThunder(); this.scheduleThunder(); }, nextThunderDelay() * 1000); }
 private playThunder() { const ctx = this.context, out = this.ambience; if (!ctx || !out || ctx.state === 'closed') return; void this.loadSample('thunder').then(buffer => { if (!buffer || ctx.state === 'closed') return; const src = ctx.createBufferSource(), gain = ctx.createGain(), muffle = ctx.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = OUTSIDE_LOWPASS; src.buffer = buffer; gain.gain.value = .12; src.connect(muffle); muffle.connect(gain); gain.connect(out); src.start(); src.onended = () => { src.disconnect(); muffle.disconnect(); gain.disconnect(); }; }); }
 /** Heartbeat; pass a shorter interval to make it race. Calling again with a new interval re-paces it. */
 heartbeat(on: boolean, intervalMs = 760) {
  if (!on) { if (this.heartbeatTimer) clearInterval(this.heartbeatTimer); this.heartbeatTimer = null; this.heartbeatMs = 0; return; }
  if (this.heartbeatTimer && this.heartbeatMs === intervalMs) return; if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
  const beat = () => { this.tone(130, .18, .14, 'sine', 72); this.tone(110, .22, .11, 'sine', 62, Math.min(.18, intervalMs / 4000)); }; beat(); this.heartbeatMs = intervalMs; this.heartbeatTimer = setInterval(beat, intervalMs);
 }
 /** Pocket-watch tick-tock for building urgency; a shorter interval ticks faster. */
 clock(on: boolean, intervalMs = 500) {
  if (!on) { if (this.clockTimer) clearInterval(this.clockTimer); this.clockTimer = null; this.clockMs = 0; return; }
  if (this.clockTimer && this.clockMs === intervalMs) return; if (this.clockTimer) clearInterval(this.clockTimer);
  const tick = () => { this.clockTock = !this.clockTock; const f = this.clockTock ? 2600 : 2100; this.tone(f, .035, .05, 'square', f * .8); this.noise(.03, .05, 4200, 2, 'bandpass'); }; tick(); this.clockMs = intervalMs; this.clockTimer = setInterval(tick, intervalMs);
 }
 /** Fast filtered-noise sweep for whip-pans and camera swoops. */
 private whoosh() {
  const ctx = this.live(); if (!ctx || !this.sfxBus) return; const t = ctx.currentTime, d = .42; const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx);
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(260, t); f.frequency.exponentialRampToValueAtTime(3200, t + d * .7); f.frequency.exponentialRampToValueAtTime(900, t + d);
  const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.34, t + d * .6); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  src.connect(f); f.connect(g); g.connect(this.sfxBus); if (this.reverb) g.connect(this.reverb); src.start(t, Math.random(), d + .05);
 }
 click() { this.tone(1050 + Math.random() * 280, .035, .028, 'triangle', 850); }
 step(surface: 'wood' | 'rug' = 'wood', running = false) { this.mark(`footstep:${surface}`); const set = surface === 'rug' ? RUG : WOOD; const i = Math.floor(Math.random() * set.length); this.sample(set[i] ?? 'wood0', FOOTSTEP_GAIN * (surface === 'rug' ? .8 : 1) * (.92 + Math.random() * .16) * (running ? .95 : 1), .94 + Math.random() * .12); }
 creak() { this.mark('creak'); this.sample('creak', .62); }
 whisper() { this.tone(440, .8, .04, 'sine', 440 * .6, 0, true); this.tone(447, .8, .032, 'sine'); }
 buzz() { this.tone(120, .25, .04, 'sawtooth'); }
 tune(correct: boolean) { [130, 155, 196].forEach((f, i) => this.tone(correct ? f : f * (1.07 + i * .12), 1, .075, 'triangle')); }
 testSound(name: 'footstep' | 'phone' | 'inspect' | 'evidence') {
  this.start();
  if (name === 'footstep') this.step('wood');
  else if (name === 'inspect') this.inspectObject('letters');
  else if (name === 'evidence') this.sfx('evidence');
  else this.sfx('ring');
 }
 meter() {
  const base = { rms: 0, peak: 0, sfxRms: 0, sfxPeak: 0, musicPlaying: this.musicReady && this.musicOn, musicTime: this.context?.currentTime ?? 0, state: this.context?.state ?? 'none', sfxVolume: this.settings.sfx, lastEffect: this.lastEffect, lastEffectAt: this.lastEffectAt, activeSamples: this.activeSamples };
  if (!this.analyser) return base; const v = this.meterBuf; const read = (a: AnalyserNode) => { a.getFloatTimeDomainData(v); let s = 0, p = 0; for (let i = 0; i < v.length; i++) { const x = v[i] ?? 0; s += x * x; p = Math.max(p, Math.abs(x)); } return { rms: Math.sqrt(s / v.length), peak: p }; }; const main = read(this.analyser), effects = this.sfxAnalyser ? read(this.sfxAnalyser) : { rms: 0, peak: 0 }; return { ...base, rms: main.rms, peak: main.peak, sfxRms: effects.rms, sfxPeak: effects.peak };
 }
 dispose() { const ctx = this.context; if (this.thunderTimer) clearTimeout(this.thunderTimer); this.thunderTimer = null; this.loops.forEach(l => l.stop()); this.loops = []; this.thinking(false); this.heartbeat(false); this.clock(false); this.context = null; if (ctx) closeSharedAudio(ctx); }
}
let cachedNoise: AudioBuffer | null = null;
function noiseBuffer(ctx: AudioContext) { if (cachedNoise && cachedNoise.sampleRate === ctx.sampleRate) return cachedNoise; const b = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return (cachedNoise = b); }
function impulse(ctx: AudioContext, seconds: number) { const len = Math.floor(ctx.sampleRate * seconds), b = ctx.createBuffer(2, len, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); } return b; }
