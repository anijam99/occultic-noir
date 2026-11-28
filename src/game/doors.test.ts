import { describe, expect, it } from 'vitest';
import { freshState, inspect, interactionActions, isOpen, restoreSave, toggleOpen } from './story';

describe('icebox, wardrobe, medicine cabinet and lockbox doors', () => {
  it('all four open with E', () => { for (const id of ['icebox', 'wardrobe', 'cabinet', 'lockbox']) expect(interactionActions(freshState(), id)[0], id).toMatchObject({ id: 'open', verb: 'Open' }); });
  it('first Open inspects and opens; then E toggles Close / Open and the state is remembered', () => {
    let s = freshState();
    expect(interactionActions(s, 'icebox')[0]).toMatchObject({ id: 'open', key: 'E', verb: 'Open' });
    s = inspect(s, 'icebox').state;
    expect(s.inspected).toContain('icebox'); expect(isOpen(s, 'icebox')).toBe(true);
    expect(interactionActions(s, 'icebox')[0]!.verb).toBe('Close');
    s = toggleOpen(s, 'icebox'); expect(isOpen(s, 'icebox')).toBe(false);
    expect(interactionActions(s, 'icebox')[0]!.verb).toBe('Open');
    s = toggleOpen(s, 'icebox'); expect(isOpen(s, 'icebox')).toBe(true);
    // Looking again does not change it, and other objects keep their usual verbs.
    expect(isOpen(inspect(s, 'icebox').state, 'icebox')).toBe(true);
    expect(interactionActions(s, 'kettle')[0]!.id).toBe('inspect');
  });
  it('survives a save and drops anything that is not a door prop', () => {
    const s = toggleOpen(inspect(freshState(), 'wardrobe').state, 'icebox');
    const back = restoreSave(JSON.parse(JSON.stringify({ ...s, opened: [...(s.opened ?? []), 'kettle', 7] })));
    expect(back?.opened?.sort()).toEqual(['icebox', 'wardrobe']);
  });
});
