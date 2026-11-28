import { resumeSharedAudio } from './audioEngine';
import { classifyTone, voicedRms, type Tone } from './tone';

/** Browser microphone capture for push-to-talk: level metering + 16 kHz mono WAV. Browser-only; create inside effects/handlers. */
export type MicStatus = 'off' | 'ready' | 'blocked' | 'nodevice' | 'unsupported' | 'iframe';
export const MIN_SECONDS = 0.3;
/** Peak below this (≈ −50 dBFS) means the mic delivered nothing usable. Deliberately lenient. */
export const SILENT_PEAK = 0.003;
export type ClipStats = { seconds: number; inputRate: number; sentRate: number; bytes: number; peak: number; contextState: string; tone?: Tone };
export type Clip = ({ ok: true; audio: string } | { ok: false; reason: 'short' | 'silent' | 'nocontext' }) & ClipStats;
export const inIframe = () => { try { return window.self !== window.top; } catch { return true; } };
export const TARGET_RATE = 16000;
export const MAX_SECONDS = 20;

export class MicCapture {
  status: MicStatus = 'off';
  deviceId = '';
  deviceLabel = '';
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private processor: ScriptProcessorNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private chunks: Float32Array[] = [];
  private samples = 0;
  private recording = false;
  private timeData: Float32Array<ArrayBuffer> = new Float32Array(1024);
  peak = 0;

  async open(deviceId?: string): Promise<MicStatus> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return (this.status = 'unsupported');
    this.close();
    // Create and resume the AudioContext synchronously, inside the click/key gesture, before any await.
    const ctx = resumeSharedAudio().context; this.ctx = ctx;
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, ...(deviceId ? { deviceId: { exact: deviceId } } : {}) } });
    } catch (e) {
      const name = e instanceof DOMException ? e.name : '';
      this.ctx = null;
      if ((name === 'NotAllowedError' || name === 'SecurityError') && inIframe()) return (this.status = 'iframe');
      return (this.status = name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'NotReadableError' ? 'nodevice' : 'blocked');
    }
    const track = this.stream.getAudioTracks()[0];
    this.deviceId = track?.getSettings().deviceId ?? deviceId ?? '';
    this.deviceLabel = track?.label || 'Default microphone';
    this.source = ctx.createMediaStreamSource(this.stream);
    this.analyser = ctx.createAnalyser(); this.analyser.fftSize = 1024;
    this.processor = ctx.createScriptProcessor(4096, 1, 1);
    this.processor.onaudioprocess = ev => {
      if (!this.recording) return;
      const input = ev.inputBuffer.getChannelData(0);
      if (this.samples / ctx.sampleRate >= MAX_SECONDS) { this.recording = false; return; }
      this.chunks.push(new Float32Array(input)); this.samples += input.length;
    };
    const mute = ctx.createGain(); mute.gain.value = 0;
    this.source.connect(this.analyser); this.source.connect(this.processor); this.processor.connect(mute); mute.connect(ctx.destination);
    return (this.status = 'ready');
  }

  /** RMS level 0..1, allocation-free; safe to call every frame. */
  level(): number {
    if (!this.analyser) return 0;
    this.analyser.getFloatTimeDomainData(this.timeData);
    let sum = 0; for (let i = 0; i < this.timeData.length; i++) { const v = this.timeData[i] ?? 0; sum += v * v; }
    return Math.min(1, Math.sqrt(sum / this.timeData.length) * 4);
  }
  /** Fills `out` with the current waveform (-1..1), allocation-free. */
  waveform(out: Float32Array<ArrayBuffer>) { if (this.analyser) this.analyser.getFloatTimeDomainData(out); else out.fill(0); }

  /** Must be called from the keydown/pointerdown handler so resume() counts as a user gesture. */
  start() { if (!this.ctx) return false; if (this.ctx.state !== 'running') void this.ctx.resume(); this.chunks = []; this.samples = 0; this.peak = 0; this.recording = true; return true; }
  get contextState() { return this.ctx?.state ?? 'none'; }
  get inputRate() { return this.ctx?.sampleRate ?? 0; }
  get isRecording() { return this.recording; }

  /** Stops recording; returns the WAV or the exact reason it can't be sent, with stats for the debug readout. */
  stop(): Clip {
    const rate = this.ctx?.sampleRate ?? 0; this.recording = false;
    const base = { inputRate: rate, sentRate: TARGET_RATE, contextState: this.contextState };
    if (!rate) return { ok: false, reason: 'nocontext', seconds: 0, bytes: 0, peak: 0, ...base };
    const merged = new Float32Array(this.samples); let o = 0;
    for (const c of this.chunks) { merged.set(c, o); o += c.length; }
    this.chunks = [];
    let peak = 0; for (let i = 0; i < merged.length; i++) peak = Math.max(peak, Math.abs(merged[i] ?? 0));
    const seconds = merged.length / rate;
    if (seconds < MIN_SECONDS) return { ok: false, reason: 'short', seconds, bytes: 0, peak, ...base };
    if (peak < SILENT_PEAK) return { ok: false, reason: 'silent', seconds, bytes: 0, peak, ...base };
    const wav = wavBytes(downsampleTo16k(merged, rate));
    return { ok: true, audio: bytesToBase64(wav), seconds, bytes: wav.byteLength, peak, tone: classifyTone(voicedRms(merged), peak), ...base };
  }

  close() {
    this.recording = false; this.processor?.disconnect(); this.source?.disconnect(); this.analyser?.disconnect();
    this.stream?.getTracks().forEach(t => t.stop());
    this.stream = null; this.ctx = null; this.analyser = null; this.processor = null; this.source = null;
    if (this.status === 'ready') this.status = 'off';
  }

  static async devices(): Promise<MediaDeviceInfo[]> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return [];
    return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput');
  }
}

export function downsampleTo16k(input: Float32Array, rate: number): Int16Array {
  const ratio = rate / TARGET_RATE; const length = Math.floor(input.length / ratio); const out = new Int16Array(length);
  for (let i = 0; i < length; i++) {
    const start = Math.floor(i * ratio), end = Math.max(start + 1, Math.floor((i + 1) * ratio)); let sum = 0;
    for (let j = start; j < end && j < input.length; j++) sum += input[j] ?? 0;
    const v = Math.max(-1, Math.min(1, sum / (end - start)));
    out[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
  }
  return out;
}
export function bytesToBase64(bytes: Uint8Array): string {
  let s = ''; const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) s += String.fromCharCode(...bytes.subarray(i, i + step));
  return btoa(s);
}

/** 16-bit mono WAV container (Inworld STT needs a container, not raw PCM). */
export function wavBytes(pcm: Int16Array): Uint8Array {
  const out = new Uint8Array(44 + pcm.byteLength); const v = new DataView(out.buffer);
  const str = (o: number, t: string) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + pcm.byteLength, true); str(8, 'WAVE'); str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, TARGET_RATE, true); v.setUint32(28, TARGET_RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, pcm.byteLength, true);
  out.set(new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength), 44); return out;
}
