/** Mouse-look rules, kept free of React/three so they are unit-tested. */
export const LOOK_SCALE = 0.0022; // radians per mouse count at sensitivity 1
export const MAX_EVENT_DELTA = 120; // per-event cap (counts)
export const SPIKE_DELTA = 400; // larger single events are Chrome pointer-lock glitches: dropped
export const LOOK_SMOOTH_PER_FRAME = 0.5; // fraction of the gap closed per 60 fps frame
export function filterMouseDelta(x: number, y: number): [number, number] | null {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  if (Math.abs(x) > SPIKE_DELTA || Math.abs(y) > SPIKE_DELTA) return null;
  const c = (v: number) => Math.max(-MAX_EVENT_DELTA, Math.min(MAX_EVENT_DELTA, v));
  return [c(x), c(y)];
}
export const clampPitch = (p: number) => Math.max(-1.4, Math.min(1.4, p));
/** Frame-rate independent blend: equals LOOK_SMOOTH_PER_FRAME at 60 fps. */
export const lookBlend = (dt: number) => 1 - Math.pow(1 - LOOK_SMOOTH_PER_FRAME, Math.max(0, dt) * 60);
