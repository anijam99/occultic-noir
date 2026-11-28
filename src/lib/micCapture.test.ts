import { describe, expect, it } from 'vitest';
import { downsampleTo16k, wavBytes } from './micCapture';
describe('mic capture encoding', () => {
  it('wraps PCM in a 16 kHz mono WAV header', () => {
    const w = wavBytes(new Int16Array([1, 2, 3])); const v = new DataView(w.buffer);
    expect(String.fromCharCode(...w.slice(0, 4))).toBe('RIFF'); expect(v.getUint32(24, true)).toBe(16000); expect(v.getUint16(22, true)).toBe(1); expect(w.length).toBe(50);
  });
  it('downsamples 48 kHz to 16 kHz', () => { expect(downsampleTo16k(new Float32Array(4800), 48000)).toHaveLength(1600); });
});
import { wavInfo } from './craneTalkEndpoint';
import { bytesToBase64 } from './micCapture';
describe('mic clip sanity', () => {
  it('clamps out-of-range samples instead of wrapping', () => {
    const pcm = downsampleTo16k(new Float32Array([2, 2, 2, -2, -2, -2]), 48000);
    expect(Array.from(pcm)).toEqual([32767, -32768]);
  });
  it('server reads the real rate and duration from the WAV the browser sends', () => {
    const info = wavInfo(bytesToBase64(wavBytes(new Int16Array(16000))));
    expect(info).toMatchObject({ rate: 16000, channels: 1, bits: 16, bytes: 32044 });
    expect(info?.seconds).toBeCloseTo(1);
  });
});
