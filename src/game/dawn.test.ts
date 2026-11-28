import { describe, expect, it } from 'vitest';
import { dawnFade, fadedVoice } from './dawn';

describe('Elias fades toward dawn', () => {
  it('stays clear early, then slows and quietens gently up to the last clue', () => {
    expect(dawnFade(0, 11)).toBe(0); expect(dawnFade(3, 11)).toBe(0); expect(dawnFade(11, 11)).toBe(1);
    expect(fadedVoice(0)).toEqual({ rate: 1, volume: 1 });
    const end = fadedVoice(1); expect(end.rate).toBeCloseTo(.9); expect(end.volume).toBeCloseTo(.7);
    expect(fadedVoice(dawnFade(7, 11)).rate).toBeGreaterThan(end.rate);
  });
});
