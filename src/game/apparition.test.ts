import { describe, expect, it } from 'vitest';
import { bloodSpread, LEAN_POSITION, LEAN_YAW, newApparitionState, stepApparition } from './apparition';
import { blocked, furniture } from './world';

describe('Crane record-player lean', () => {
 it('removes the kitchen dining table collision', () => { expect(furniture['table']).toBeUndefined(); expect(blocked(-3.6, 3.6, false)).toBe(false); });
 it('stands at the record cabinet instead of a wander stop', () => {
  expect(LEAN_POSITION[0]).toBeCloseTo(-1.045); expect(LEAN_POSITION[1]).toBeCloseTo(1.1);
  expect(LEAN_YAW).toBe(-Math.PI / 2); expect(blocked(...LEAN_POSITION, false)).toBe(false);
 });
 it('never changes position or yaw while his smoke clock advances', () => {
  const s = newApparitionState(); const position = [...s.position];
  for (let i = 0; i < 2400; i++) stepApparition(s, .05, true);
  expect(s.position).toEqual(position); expect(s.yaw).toBe(LEAN_YAW); expect(s.moving).toBe(false); expect(s.time).toBeCloseTo(120);
 });
 it('stays frozen while the player is in a menu', () => { const s = newApparitionState(); const before = structuredClone(s); stepApparition(s, .05, false); expect(s).toEqual(before); });
 it('lets blood seep outward without growing beyond its floor patch', () => { expect(bloodSpread(0)).toBe(.65); expect(bloodSpread(35)).toBeGreaterThan(.65); expect(bloodSpread(10000)).toBe(1); });
});
