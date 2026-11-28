import { describe, expect, it } from 'vitest';
import { heardMotive, motives, accuse, askAbout, canAccuse, clues, freshState, heardConfirmation, heardSuspect, inspect, inspectPresentation, interactionActions, markCalled, objective, objects, proves, recite, rejection, restoreSave, spellMatches, SPELL, suspects, type GameState } from './story';
import { blocked, dampVelocity, hotspots, inputVector, move } from './world';

const open = (): GameState => recite(freshState(), SPELL).state;
function solve(): GameState { let s = inspect(freshState(), 'study').state; s = recite(s, SPELL).state; for (const id of ['letters', 'board', 'desk', 'kettle', 'portrait', 'body', 'body', 'feather', 'books', 'note']) s = inspect(s, id).state; return s; }

describe('the murder of Elias Crane', () => {
  it('has eleven clues, three suspects, and a hotspot for every object', () => {
    expect(Object.keys(clues)).toHaveLength(11); expect(suspects.map(s => s.id)).toEqual(['odessa', 'samuel', 'lucien']);
    // The armchair is scenery only: kept in the catalogue (old saves may list it) but not pickable.
    for (const id of Object.keys(objects)) if (id !== 'chair') expect(hotspots[id], id).toBeDefined();
    expect(hotspots['chair']).toBeUndefined();
    for (const id of Object.keys(hotspots)) expect(objects[id], id).toBeDefined();
  });
  it('has no Ghost Sight, combination lock or hidden objects left', () => {
    const text = JSON.stringify({ objects, clues });
    expect(text).not.toMatch(/ghost sight|combination|four digits|1936/i);
    expect(Object.values(objects).some(o => 'hidden' in o)).toBe(false);
  });
  it('the study stays sealed until the counter-verse is spoken', () => {
    expect(inspect(freshState(), 'body').lines).toEqual([]);
    expect(recite(freshState(), 'open sesame').opened).toBe(false);
    const r = recite(freshState(), SPELL); expect(r.opened).toBe(true); expect(r.state.studyOpen).toBe(true);
    expect(blocked(0, -3.05, false)).toBe(true); expect(blocked(0, -3.05, true)).toBe(false);
  });
  it('accepts an imperfect transcript of the spell but not a fragment', () => {
    expect(spellMatches('by salt and by silver by candle and key what was sealed in the dark now open for me')).toBe(true);
    expect(spellMatches('Bye, salt and silver. Candle and keys. What was sealed in the dock, now opened for me.')).toBe(true);
    expect(spellMatches('by salt and by silver')).toBe(false);
  });
  it('the grimoire teaches the spell; looking at the seal adds the gold seal clue', () => {
    expect(inspect(freshState(), 'lore').state.spellKnown).toBe(true);
    expect(inspect(freshState(), 'lore').lines.join(' ')).toContain(SPELL);
    expect(inspect(freshState(), 'study').state.clues).toEqual(['seal']);
  });
  it('the body gives the knife, and a second look finds the bite mark gag', () => {
    const first = inspect(open(), 'body'); expect(first.newClues).toEqual(['knife']);
    const second = inspect(first.state, 'body'); expect(second.newClues).toEqual(['bite']); expect(second.lines.join(' ')).toMatch(/Odessa/);
  });
  it('the telephone opens the phone and records who was called', () => {
    expect(inspect(freshState(), 'telephone').modal).toBe('phone');
    expect(markCalled(markCalled(freshState(), 'lucien'), 'lucien').calls).toEqual(['lucien']);
  });
  it('the killer can be named from the start (demo rules), but not after the verdict', () => {
    expect(canAccuse(freshState())).toBe(true); expect(canAccuse({ ...freshState(), ending: 'bound' })).toBe(false);
    expect(canAccuse(inspect(open(), 'body').state)).toBe(true);
  });
  it.each([['knife', 'contract'], ['photo', 'note'], ['feather', 'note'], ['cups', 'contract'], ['seal', 'note'], ['diary', 'contract']] as const)('names Samuel, the soul motive, and proof of who (%s) and why (%s)', (a, b) => {
    expect(accuse(solve(), 'samuel', [a, b], 'soul').ending).toBe('released');
  });
  it('the verdict needs a motive, and the wrong motive loses', () => {
    const s = solve(); expect(accuse(s, 'samuel', ['knife', 'note'])).toBe(s);
    for (const m of ['trial', 'jealousy', 'revenge'] as const) expect(accuse(s, 'samuel', ['knife', 'note'], m).ending).toBe('bound');
    expect(rejection('samuel', ['knife', 'note'], 'trial')).toMatch(/not why/);
  });
  it('hears the motive in plain words, and refuses to guess between two', () => {
    expect(heardMotive('He killed him to save his soul from the contract')).toBe('soul');
    expect(heardMotive('to stop the trial')).toBe('trial'); expect(heardMotive('jealousy')).toBe('jealousy'); expect(heardMotive('pure revenge')).toBe('revenge');
    expect(heardMotive('because reasons')).toBeNull(); expect(heardMotive('revenge, or jealousy')).toBeNull();
    expect(motives).toHaveLength(4);
  });
  it('needs both who and why, and rejects the red herrings', () => {
    const s = solve();
    expect(proves('samuel', ['knife', 'photo'])).toBe(false); expect(proves('samuel', ['note', 'contract'])).toBe(false);
    expect(accuse(s, 'lucien', ['card', 'casefile'], 'trial').ending).toBe('bound');
    expect(accuse(s, 'odessa', ['bite', 'seal'], 'jealousy').ending).toBe('bound');
    expect(rejection('lucien', ['card', 'casefile'])).toMatch(/teeth/); expect(rejection('samuel', ['knife', 'photo'], 'soul')).toMatch(/showed me nothing that proves it/);
  });
  it('one wrong verdict sends Elias to Limbo; endings are final', () => {
    const s = accuse(solve(), 'lucien', ['card', 'casefile'], 'trial');
    expect(s.ending).toBe('bound'); expect(s.wrongAnswers).toBe(1); expect(accuse(s, 'samuel', ['knife', 'note'], 'soul')).toBe(s);
  });
  it('objectives walk through the case in order', () => {
    expect(objective(freshState())).toMatch(/card under the front door/);
    const looked = inspect(freshState(), 'letters').state; expect(objective(looked)).toMatch(/spell sealing the study/);
    expect(objective(inspect(looked, 'lore').state)).toMatch(/recite the counter-verse/);
    expect(objective(open())).toMatch(/examine Elias’s body/);
    // One piece of evidence (the knife on the body) is enough to name the killer.
    expect(objective(inspect(open(), 'body').state)).toMatch(/name the killer/);
    expect(canAccuse(inspect(open(), 'body').state)).toBe(true);
  });
  it('restores a save and rejects corruption and old-version saves', () => {
    const s = { ...solve(), calls: ['odessa'] as GameState['calls'], studyEntered: true, playSeconds: 99 };
    expect(restoreSave(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(restoreSave({ ...s, clues: ['matchbook'] })).toBeNull(); expect(restoreSave({ ...s, calls: ['kreel'] })).toBeNull();
    expect(restoreSave({ ...s, spellKnown: undefined })).toBeNull();
  });
});

describe('interaction panel actions', () => {
  it('the sealed door offers reciting first, then looking', () => {
    const a = interactionActions(freshState(), 'study'); expect(a[0]).toMatchObject({ id: 'recite', key: 'V' }); expect(a[1]?.id).toBe('inspect');
  });
  it('the telephone offers a call; every object offers asking Elias', () => {
    expect(interactionActions(freshState(), 'telephone')[0]?.id).toBe('phone');
    for (const id of ['letters', 'telephone', 'chair']) expect(interactionActions(freshState(), id).some(x => x.id === 'ask')).toBe(true);
  });
  it('asking Elias never inspects and uses the follow-up once seen', () => {
    const s = freshState(); expect(askAbout(s, 'record')).toMatch(/record player/i);
    expect(askAbout({ ...s, inspected: ['record'] }, 'record')).toBe(objects['record']?.followup);
  });
  it('one-line objects show a subtitle; story objects open the pop-up', () => {
    expect(inspectPresentation('chair', inspect(freshState(), 'chair'))).toEqual({ kind: 'subtitle', line: objects['chair']!.lines[0] });
    for (const id of ['lore', 'study', 'telephone', 'body']) expect(inspectPresentation(id, { lines: ['a'] }).kind).toBe('dialogue');
  });
});

describe('spoken accusation', () => {
  it('matches each spoken name to one person', () => {
    expect(heardSuspect('It was Samuel Ardent')).toBe('samuel'); expect(heardSuspect('Sam did it')).toBe('samuel');
    expect(heardSuspect('Odessa Vane')).toBe('odessa'); expect(heardSuspect('the vampire, Lark')).toBe('lucien');
  });
  it('refuses unclear or multiple names instead of guessing', () => {
    expect(heardSuspect('Elias Crane')).toBeNull(); expect(heardSuspect('the butler')).toBeNull(); expect(heardSuspect('Odessa or Lark')).toBeNull();
  });
  it('hears yes and no', () => {
    expect(heardConfirmation('Yes.')).toBe(true); expect(heardConfirmation("yeah that's him")).toBe(true);
    expect(heardConfirmation('No, try again')).toBe(false); expect(heardConfirmation('hmm')).toBeNull();
  });
});

describe('movement', () => {
  it('walls, furniture and the sealed door collide', () => { expect(blocked(-3.65, -3.65, true)).toBe(true); expect(blocked(-2.6, 5, false)).toBe(false); expect(move([0, 0], .1, 0, false)).toEqual([0, 0]); });
  it('touch and keyboard forward share the same axis', () => { expect(inputVector(new Set(['KeyW']), [0, 0])).toEqual([1, 0]); expect(inputVector(new Set(), [0, -1])).toEqual([1, 0]); });
  it('walking accelerates and decelerates rather than snapping', () => { const v = dampVelocity(0, 1.65, .05); expect(v).toBeGreaterThan(0); expect(v).toBeLessThan(1.65); expect(dampVelocity(v, 0, .05)).toBeLessThan(v); });
});

import { rememberObject } from './story';
describe('object memory in the save', () => {
  it('remembers what was said about an object, marks it discussed, and survives a reload', () => {
    const s = rememberObject(freshState(), 'chair', 'The player mocked the chair.');
    expect(s.notes?.['chair']).toBe('The player mocked the chair.'); expect(s.discussed).toContain('chair');
    expect(restoreSave(JSON.parse(JSON.stringify(s)))?.notes).toEqual({ chair: 'The player mocked the chair.' });
    expect(rememberObject(freshState(), 'tomato', 'x')).toEqual(freshState());
  });
});
