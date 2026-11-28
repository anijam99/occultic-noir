import { describe, expect, it } from 'vitest';
import { classifyTone, voicedRms } from '@/lib/tone';

const tone = (amp: number, seconds = 1, rate = 16000) => { const a = new Float32Array(seconds * rate); for (let i = 0; i < a.length; i++) a[i] = amp * Math.sin(i / 7); return a; };
describe('tone of voice', () => {
  it('shouting, talking and whispering fall in different bands, with silence between words ignored', () => {
    const shout = tone(.45), talk = tone(.12), hush = tone(.03);
    expect(classifyTone(voicedRms(shout), .45)).toBe('loud');
    expect(classifyTone(voicedRms(talk), .12)).toBe('calm');
    expect(classifyTone(voicedRms(hush), .03)).toBe('whisper');
    const gappy = new Float32Array(32000); gappy.set(tone(.45, .5), 0); // half a second of shouting, then silence
    expect(classifyTone(voicedRms(gappy), .45)).toBe('loud');
    expect(classifyTone(0, 0)).toBe('calm');
  });
});
