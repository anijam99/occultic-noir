/**
 * Elias's voice fades as dawn gets closer (measured by how much of the case you have found): his lines play a little
 * slower, lower and quieter. Applied in the browser, so recorded and live lines fade the same way.
 */
export type VoiceFade = { rate: number; volume: number };
/** 0 at the start of the case, 1 with every clue found; the first three clues don't count (the opening stays clear). */
export function dawnFade(found: number, total: number): number { return Math.max(0, Math.min(1, (found - 3) / Math.max(1, total - 3))); }
export function fadedVoice(fade: number): VoiceFade { return { rate: 1 - .1 * fade, volume: 1 - .3 * fade }; }
