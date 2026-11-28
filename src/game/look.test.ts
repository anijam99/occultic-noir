import { describe, expect, it } from 'vitest';
import { filterMouseDelta, lookBlend, MAX_EVENT_DELTA } from './look';
describe('mouse look', () => {
  it('drops huge spike events', () => { expect(filterMouseDelta(900, 3)).toBeNull(); });
  it('caps large but plausible events', () => { expect(filterMouseDelta(250, -250)).toEqual([MAX_EVENT_DELTA, -MAX_EVENT_DELTA]); });
  it('passes normal movement through', () => { expect(filterMouseDelta(4, -2)).toEqual([4, -2]); });
  it('smoothing is the same over one 30fps frame as two 60fps frames', () => {
    const one = lookBlend(1 / 30), k = lookBlend(1 / 60), two = 1 - (1 - k) * (1 - k);
    expect(one).toBeCloseTo(two, 6); expect(k).toBeCloseTo(0.5, 6);
  });
});
