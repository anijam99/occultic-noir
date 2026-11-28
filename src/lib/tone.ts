/** Tone of voice from the recorded clip, measured locally (no network): how loud the spoken parts were. */
export type Tone = 'whisper' | 'calm' | 'loud';
/** RMS of the frames that contain speech (quiet gaps between words would otherwise drag a shout down to "calm"). */
export function voicedRms(samples: Float32Array, frame = 1024, gate = 0.008): number {
  let sum = 0, n = 0;
  for (let i = 0; i + frame <= samples.length; i += frame) {
    let s = 0; for (let j = i; j < i + frame; j++) { const v = samples[j] ?? 0; s += v * v; }
    const rms = Math.sqrt(s / frame); if (rms >= gate) { sum += s; n += frame; }
  }
  return n ? Math.sqrt(sum / n) : 0;
}
/** Deliberately forgiving: only a clear shout is "loud" and only a clear hush is "whisper". */
export function classifyTone(rms: number, peak: number): Tone {
  if (rms >= 0.2 || (rms >= 0.12 && peak >= 0.95)) return 'loud';
  if (rms > 0 && rms < 0.025 && peak < 0.15) return 'whisper';
  return 'calm';
}
