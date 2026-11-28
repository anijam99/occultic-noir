/**
 * What Esc does on the menus that layer over play: it closes the one on top and goes back to where you came from,
 * so the key that opened a screen also closes it.
 * - pause menu → back to the game (ignored for a moment right after pausing: some browsers also deliver the Esc
 *   press that released the mouse, which would otherwise close the menu the instant it opened)
 * - casebook → back to the game, or to the pause menu if it was opened from there
 * - accuse screen → back to the casebook
 * - mic check opened from Settings or Resume → back there (the first-run mic check cannot be skipped this way)
 */
export type EscapeAction = 'resume' | 'pause' | 'casebook' | 'settings' | null;
export const PAUSE_ESC_GUARD_MS = 300;
export function escapeAction(mode: string, ctx: { casebookFrom: 'explore' | 'pause'; micFrom: 'start' | 'settings' | 'resume'; msSincePause: number; repeat?: boolean }): EscapeAction {
  if (mode === 'pause') return !ctx.repeat && ctx.msSincePause > PAUSE_ESC_GUARD_MS ? 'resume' : null;
  if (mode === 'casebook') return ctx.casebookFrom === 'pause' ? 'pause' : 'resume';
  if (mode === 'accuse') return 'casebook';
  if (mode === 'miccheck') return ctx.micFrom === 'settings' ? 'settings' : ctx.micFrom === 'resume' ? 'resume' : null;
  return null;
}
