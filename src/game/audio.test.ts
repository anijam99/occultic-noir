import { describe, expect, it } from 'vitest';
import { MUSIC_OVER_RAIN_DB, DEFAULT_AMBIENCE_VOLUME, MUSIC_SOURCE_DB, RAIN_BASE_GAIN, RAIN_SOURCE_DB, musicBusGain, DEFAULT_SFX_VOLUME, DUCK_LEVEL, RAIN_LOWPASS, RAIN_REDUCTION, RAIN_SPEECH_DUCK, RUN_STRIDE, THUNDER_MAX_SECONDS, THUNDER_MIN_SECONDS, WALK_STRIDE, floorSurface, footstepStride, nextThunderDelay, objectSample, trimSilence } from './audio';
describe('music loop', () => {
  it('trims leading and trailing silence so the loop point has no gap', () => {
    const d = new Float32Array(100); for (let i = 20; i < 80; i++) d[i] = .5;
    expect(trimSilence(d, 100)).toEqual([.2, .8]);
  });
    it('ducks music by about 40% under speech', () => { expect(DUCK_LEVEL).toBeCloseTo(.6); });
    it('muffles the rain heavily (behind glass) and reduces its gain by 6 dB', () => { expect(RAIN_LOWPASS).toBeLessThanOrEqual(1500); expect(20 * Math.log10(RAIN_REDUCTION)).toBeCloseTo(-6); });
    it('ducks rain further than music while anyone speaks', () => { expect(RAIN_SPEECH_DUCK).toBe(.35); expect(RAIN_SPEECH_DUCK).toBeLessThan(DUCK_LEVEL); });
    it('spaces distant thunder between 60 and 120 seconds', () => { expect(nextThunderDelay(0)).toBe(THUNDER_MIN_SECONDS); expect(nextThunderDelay(1)).toBe(THUNDER_MAX_SECONDS); });
});
describe('audible effects', () => {
  it('defaults rain/ambience to between 25% and 30%', () => { expect(DEFAULT_AMBIENCE_VOLUME).toBeGreaterThanOrEqual(.25); expect(DEFAULT_AMBIENCE_VOLUME).toBeLessThanOrEqual(.3); });
  it('plays music well above the rain at default settings', () => {
    const music = MUSIC_SOURCE_DB + 20 * Math.log10(musicBusGain(.8)), rain = RAIN_SOURCE_DB + 20 * Math.log10(RAIN_BASE_GAIN * DEFAULT_AMBIENCE_VOLUME);
    expect(music - rain).toBeCloseTo(MUSIC_OVER_RAIN_DB, 1); expect(MUSIC_OVER_RAIN_DB).toBeGreaterThanOrEqual(20);
  });
  it('defaults sound effects to 80%', () => { expect(DEFAULT_SFX_VOLUME).toBe(.8); });
  it('uses shorter strides when running so steps are faster', () => { expect(footstepStride(true)).toBe(RUN_STRIDE); expect(RUN_STRIDE).toBeLessThan(WALK_STRIDE); });
  it('uses rug footsteps on the living-room rug and wood elsewhere', () => { expect(floorSurface(-3.1,.2)).toBe('rug'); expect(floorSurface(-2.6,6.3)).toBe('wood'); });
  it('matches object foley to paper, brass, drawers, cloth, phone and typewriter', () => {
    expect(objectSample('letters')).toBe('paper'); expect(objectSample('lockbox')).toBe('brass'); expect(objectSample('desk')).toBe('drawer');
    expect(objectSample('coat')).toBe('cloth'); expect(objectSample('telephone')).toBe('bookThump'); expect(objectSample('typewriter')).toBe('tick');
  });
});

