import { describe, expect, it } from 'vitest';
import { lineHoldMs } from './cinematicTiming';
import { TRAILER_SPOKEN } from './trailer';
import { PITCH_LINES } from './pitch';

describe('cinematics never hang on a voice', () => {
  it('every line gets enough time to finish but a bounded hold', () => {
    for (const text of [...TRAILER_SPOKEN.map(l => l.line), ...PITCH_LINES.map(l => l.text)]) {
      const words = text.split(/\s+/).length;
      expect(lineHoldMs(text), text).toBeGreaterThan(words / 2.2 * 1000); // slower than a slow speaker
      expect(lineHoldMs(text)).toBeLessThanOrEqual(15_000);
    }
    expect(lineHoldMs('x'.repeat(2000))).toBe(15_000);
  });
});
