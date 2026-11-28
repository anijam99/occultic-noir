import { describe, expect, it } from 'vitest';
import { DECISIVE, SHOWDOWN, heardClue, nameKiller, presentProof } from './showdown';
import { freshState, heardSuspect, inspect, recite, SPELL, type GameState } from './story';
import { scriptedVoiceLines } from './voiceLines';
import { CHARACTERS } from './characters';

const ready: GameState = { ...freshState(), studyOpen: true, clues: ['knife', 'cups', 'card'] };

describe('finale showdown', () => {
  it('the demo path: open the study, look at the body, name Samuel, prove it with the knife', () => {
    let s = recite(freshState(), SPELL).state; s = inspect(s, 'body').state;
    expect(s.clues).toEqual(['knife']);
    expect(nameKiller(s, 'samuel').outcome).toBe('prove');
    expect(presentProof(s, 'knife', 0).state.ending).toBe('released');
  });
  it('the right name gets "Prove it"; a wrong name is a wrong verdict; accusing works with no evidence (demo rules)', () => {
    expect(nameKiller(ready, 'samuel').outcome).toBe('prove');
    const wrong = nameKiller(ready, 'lucien'); expect(wrong.outcome).toBe('deny'); expect(wrong.state.ending).toBe('bound');
    expect(nameKiller(freshState(), 'samuel').outcome).toBe('prove');
    expect(heardSuspect('It was Samuel')).toBe('samuel'); expect(heardSuspect('the angel did it, Sam')).toBe('samuel');
  });
  it('decisive proof breaks him; a weak one is scoffed at once, then he breaks under pressure; unfound evidence still counts (demo rules)', () => {
    expect(presentProof(ready, 'knife', 0)).toMatchObject({ outcome: 'crack', state: { ending: 'released' } });
    expect(presentProof(ready, 'cups', 0)).toMatchObject({ outcome: 'scoff', state: { ending: null } });
    expect(presentProof(ready, 'card', 1)).toMatchObject({ outcome: 'pressure', state: { ending: 'released' } });
    expect(presentProof(freshState(), 'feather', 0).outcome).toBe('crack'); expect(presentProof(freshState(), null, 0).outcome).toBe('scoff');
  });
  it('hears the evidence by everyday names', () => {
    expect(heardClue('his knife!', ready.clues)).toEqual({ clue: 'knife' });
    expect(heardClue('the two teacups', ready.clues)).toEqual({ clue: 'cups' });
    expect(heardClue('a white feather', ready.clues)).toEqual({ missing: 'feather' });
    expect(heardClue('I have nothing', ready.clues)).toEqual({});
  });
  it('every showdown line is queued for `npm run voices` in the speaker’s voice', () => {
    const q = scriptedVoiceLines(), has = (text: string, voiceId: string) => q.some(l => l.text === text && l.voiceId === voiceId);
    const sam = CHARACTERS.samuel.voiceId;
    expect(has(SHOWDOWN.prove, sam)).toBe(true); expect(has(SHOWDOWN.scoff, sam)).toBe(true); expect(has(SHOWDOWN.last, sam)).toBe(true);
    for (const c of DECISIVE) expect(has(SHOWDOWN.crack[c]!, sam), c).toBe(true);
    expect(has(SHOWDOWN.deny.odessa, CHARACTERS.odessa.voiceId)).toBe(true); expect(has(SHOWDOWN.deny.lucien, CHARACTERS.lucien.voiceId)).toBe(true);
    expect(has(SHOWDOWN.eliasFail, CHARACTERS.elias.voiceId)).toBe(true);
  });
});
