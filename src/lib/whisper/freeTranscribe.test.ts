import { describe, expect, it } from 'vitest';
import { cleanTranscript, wavToFloat32 } from './freeTranscribe';
import { bytesToBase64, wavBytes } from '@/lib/micCapture';

describe('free in-browser transcription', () => {
  it('turns the recorder’s 16 kHz WAV into Whisper’s Float32 samples', () => {
    const pcm = new Int16Array([0, 16384, -16384, 32767, -32768]);
    const out = wavToFloat32(bytesToBase64(wavBytes(pcm)))!;
    expect(out).toHaveLength(5); expect(out[1]).toBeCloseTo(.5, 3); expect(out[2]).toBeCloseTo(-.5, 3); expect(out[4]).toBe(-1);
  });
  it('rejects anything that is not a WAV', () => { expect(wavToFloat32(btoa('not a wav file at all, definitely not RIFF'))).toBeNull(); });
  it('treats Whisper’s silence hallucinations as no words, keeps real speech', () => {
    for (const t of [' [BLANK_AUDIO] ', 'you', 'Thank you.', '(silence)']) expect(cleanTranscript(t)).toBe('');
    expect(cleanTranscript('  Elias,  who killed you? ')).toBe('Elias, who killed you?');
  });
});
