import { furniture } from './world';

export type Point = [number, number];
export const BODY_POSITION: Point = [3.2, -4.05];
// The baked folded-arm pose rests its rear hip against the cabinet's long side.
const cabinet = furniture['record'];
export const LEAN_POSITION: Point = [(cabinet?.x ?? -.45) - .595, cabinet?.z ?? 1.1];
export const LEAN_YAW = -Math.PI / 2;
export type ApparitionState = { position: Point; moving: false; time: number; yaw: number };
export function newApparitionState(): ApparitionState {
 return { position: [...LEAN_POSITION], moving: false, time: 0, yaw: LEAN_YAW };
}
export function stepApparition(state: ApparitionState, delta: number, active: boolean) {
 if (!active) return;
 state.time += Math.min(Math.max(delta, 0), .05);
}
export function bloodSpread(seconds: number) { return .65 + .35 * (1 - Math.exp(-Math.max(0, seconds) / 35)); }
