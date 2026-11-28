import { describe, expect, it } from 'vitest';
import { escapeAction, PAUSE_ESC_GUARD_MS } from './escape';

const base = { casebookFrom: 'explore' as const, micFrom: 'start' as const, msSincePause: 1000 };
describe('Esc closes what it opened', () => {
  it('closes the pause menu, but not with the same press that paused', () => {
    expect(escapeAction('pause', base)).toBe('resume');
    expect(escapeAction('pause', { ...base, msSincePause: PAUSE_ESC_GUARD_MS - 50 })).toBeNull();
    expect(escapeAction('pause', { ...base, repeat: true })).toBeNull();
  });
  it('returns from the casebook to wherever it was opened', () => {
    expect(escapeAction('casebook', base)).toBe('resume');
    expect(escapeAction('casebook', { ...base, casebookFrom: 'pause' })).toBe('pause');
  });
  it('steps back from accusing to the casebook', () => expect(escapeAction('accuse', base)).toBe('casebook'));
  it('backs out of a mic check opened from a menu, never the first-run one', () => {
    expect(escapeAction('miccheck', { ...base, micFrom: 'settings' })).toBe('settings');
    expect(escapeAction('miccheck', { ...base, micFrom: 'resume' })).toBe('resume');
    expect(escapeAction('miccheck', base)).toBeNull();
  });
  it('leaves other modes to their own handling', () => { for (const m of ['explore', 'title', 'dialogue', 'call']) expect(escapeAction(m, base)).toBeNull(); });
});
