import { describe, expect, it } from 'vitest';
import { blocked, hotspots, roomAt } from './world';

// Level-design reachability check: flood-fill the walkable grid from the front door.
function reachable(studyOpen: boolean) {
 const step = .1, seen = new Set<string>(), rooms = new Set<string>(), queue: [number, number][] = [[-2.6, 6.8]];
 while (queue.length) {
  const [x, z] = queue.pop() as [number, number]; const key = `${Math.round(x / step)},${Math.round(z / step)}`;
  if (seen.has(key) || blocked(x, z, studyOpen) || Math.abs(x) > 6.5 || z < -5.5 || z > 9.5) continue;
  seen.add(key); rooms.add(roomAt(x, z));
  queue.push([x + step, z], [x - step, z], [x, z + step], [x, z - step]);
 }
 return { rooms, seen };
}
const reachableRooms = (open: boolean) => reachable(open).rooms;

describe('apartment layout', () => {
 it('connects the kitchen, bathroom, living room and bedroom to the front door', () => {
  const rooms = reachableRooms(false);
  for (const room of ['ENTRY HALL', 'KITCHEN', 'BATHROOM', 'LIVING ROOM', 'BEDROOM']) expect(rooms).toContain(room);
  expect(rooms).not.toContain('BACK STUDY');
 });
 it('opens the back study only once it is unlocked', () => { expect(reachableRooms(true)).toContain('BACK STUDY'); });
 it('lets the player walk within reach of every inspectable object', () => {
  const pts = [...reachable(true).seen].map(k => k.split(",").map(n => Number(n) / 10) as [number, number]);
  for (const [id, [hx, , hz]] of Object.entries(hotspots)) expect(pts.some(([x, z]) => Math.hypot(x - hx, z - hz) < 1.5), id).toBe(true);
 });
});
