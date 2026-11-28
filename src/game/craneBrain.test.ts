import { describe, expect, it } from 'vitest';
import { RateLimiter, buildMessages, characterBrief, confessionAllowed, confirmationAllowed, guardReply, interrogationState, callMood } from './craneBrain';
import { CHARACTERS, CALLERS } from './characters';
import { SPELL, freshState, isNew, markDiscussed } from './story';
import type { TalkContext } from './craneBrain';
const ctx = (over: Partial<TalkContext> = {}): TalkContext => ({ character: 'elias', question: 'Who did it?', focusId: 'typewriter', focusDiscussed: false, clues: [], discussed: [], calls: [], room: 'LIVING ROOM', objective: 'x', history: [], ...over });

describe('Elias', () => {
  it('only accepts Samuel when named with proof of who and why', () => {
    expect(confirmationAllowed('It was Sam', ['knife', 'photo'])).toBe(false);
    expect(confirmationAllowed('It was Samuel', ['knife', 'note'])).toBe(true);
    expect(confirmationAllowed('It was Lark', ['knife', 'note'])).toBe(false);
  });
  it('blocks an unearned accusation of Samuel, the counter-verse, and talk of controls', () => {
    expect(guardReply('Samuel killed me, plain and simple.', ctx())).not.toMatch(/Samuel killed/);
    expect(guardReply(`Say this: ${SPELL}`, ctx())).not.toContain('candle and key');
    expect(guardReply('Press E to look closer.', ctx())).not.toMatch(/Press E/);
    expect(guardReply('One. Two. Three.', ctx())).toBe('One. Two.');
  });
  it('does not hand Elias the solution', () => {
    const sys = buildMessages(ctx())[0]!.content;
    expect(sys).not.toMatch(/killed (him|you) with|consecrated silver knife|Samuel killed/i);
    expect(sys).toMatch(/Lark/); expect(sys).toMatch(/idiot/);
  });
  it('sends the focused object and only the last turns', () => {
    const history = Array.from({ length: 10 }, (_, i) => ({ role: (i % 2 ? 'assistant' : 'user') as 'user' | 'assistant', content: `t${i}` }));
    const m = buildMessages(ctx({ history })); expect(m.at(-1)?.content).toContain('Typewriter'); expect(m).toHaveLength(1 + 6 + 1);
  });
});

describe('people on the telephone', () => {
  it('each caller has a number, a greeting, a voice and their own brief', () => {
    for (const id of CALLERS) { const c = CHARACTERS[id]; expect(c.phone).toBeTruthy(); expect(c.greeting).toBeTruthy(); expect(c.voiceId).toMatch(/^[A-Za-z]+$/); expect(characterBrief(id)).toContain(c.name); }
    expect(new Set(Object.values(CHARACTERS).map(c => c.voiceId)).size).toBe(4);
  });
  it('Samuel confesses only with the knife and the note or contract', () => {
    expect(confessionAllowed(['knife'])).toBe(false); expect(confessionAllowed(['note', 'contract'])).toBe(false);
    expect(confessionAllowed(['knife', 'note'])).toBe(true);
    expect(guardReply('I killed him. I had to.', ctx({ character: 'samuel', clues: ['knife'] }))).not.toMatch(/I killed/);
    expect(guardReply('I killed him. I had to.', ctx({ character: 'samuel', clues: ['knife', 'contract'] }))).toMatch(/I killed/);
    expect(buildMessages(ctx({ character: 'samuel', clues: ['knife', 'note'] })).at(-1)?.content).toContain('CONFESSION_ALLOWED');
  });
  it('Lark does not know Elias is dead, speaks plainly, saw someone crying on the fire escape, and never names Samuel', () => {
    const b = characterBrief('lucien'); expect(b).toMatch(/do NOT know Elias is dead/); expect(b).toMatch(/never speak in riddles/); expect(b).toMatch(/crying his eyes out/);
    expect(buildMessages(ctx({ character: 'lucien' })).at(-1)!.content).not.toMatch(/ghost|possessed/);
    expect(guardReply('Your little Samuel killed him, darling!', ctx({ character: 'lucien' }))).not.toMatch(/Samuel killed/);
  });
  it('Samuel pretends Elias is alive; Odessa just sensed it', () => {
    expect(characterBrief('samuel')).toMatch(/pretend he is still alive/); expect(buildMessages(ctx({ character: 'samuel' })).at(-1)!.content).not.toMatch(/ghost|possessed/);
    expect(characterBrief('odessa')).toMatch(/slightly better place/); expect(characterBrief('odessa')).not.toMatch(/teacup/);
  });
  it('Odessa explains seals but will not recite the verse', () => {
    expect(characterBrief('odessa')).toMatch(/gold is blessed/);
    expect(guardReply(SPELL, ctx({ character: 'odessa' }))).toMatch(/Read it yourself/);
  });
});

describe('misc', () => {
  it('rate limits bursts', () => { const r = new RateLimiter(2, 1000, 10); expect([r.allow(0), r.allow(1), r.allow(2), r.allow(1500)]).toEqual([true, true, false, true]); });
  it('discussing removes the NEW tag', () => { expect(isNew(freshState(), 'letters')).toBe(true); expect(isNew(markDiscussed(freshState(), 'letters'), 'letters')).toBe(false); });
});

import { memoryNote, objectMemory, splitReply } from './craneBrain';
describe('object memory', () => {
  it('lists every object as not asked yet until something is said about it', () => {
    const list = objectMemory({ notes: {}, discussed: [], clues: [] });
    expect(list).toContain('- Worn armchair: not asked yet'); expect(list).not.toContain('Elias Crane’s body');
    expect(objectMemory({ notes: { chair: 'The player mocked it as an old thing to throw out; you defended it.' }, discussed: ['chair'], clues: [] })).toContain('- Worn armchair: The player mocked it');
  });
  it('sends the object in view, its memory and the reply format with what the player says', () => {
    const m = buildMessages(ctx({ focusId: 'chair', question: 'Not gonna throw out this old thing?', notes: { chair: 'The player called it ugly.' } })).at(-1)!.content;
    expect(m).toContain('The player is looking at: Worn armchair'); expect(m).toContain('Your memory of it: The player called it ugly.');
    expect(m).toContain('REPLY:'); expect(m).toContain('NOTE:');
    expect(buildMessages(ctx({ focusId: null })).at(-1)!.content).not.toContain('NOTE:');
  });
  it('splits the reply from the memory note, and falls back to what the player said', () => {
    expect(splitReply('REPLY: Watch it. That chair loved me.\nNOTE: The player mocked the chair; you defended it.')).toEqual({ reply: 'Watch it. That chair loved me.', note: 'The player mocked the chair; you defended it.' });
    expect(splitReply('Just talking.')).toEqual({ reply: 'Just talking.', note: '' });
    expect(memoryNote('', 'Not gonna throw out this old thing?')).toBe('The player said: “Not gonna throw out this old thing?”.');
  });
});

describe('interrogation', () => {
  it('stress rises when pressed or shouted at, trust falls; named evidence is a slip-up cue', () => {
    const calm = interrogationState({ question: 'Where were you on Friday, please?', history: [], clues: [] });
    const pressed = interrogationState({ question: 'Liar. Explain this knife.', tone: 'loud', clues: ['knife'], history: [{ role: 'user', content: 'Where were you? Admit it.' }, { role: 'assistant', content: 'At the vigil.' }] });
    expect(pressed.stress).toBeGreaterThan(calm.stress); expect(pressed.trust).toBeLessThan(calm.trust);
    expect(pressed.confronted).toBe('knife'); expect(calm.confronted).toBeUndefined();
    const sam = buildMessages(ctx({ character: 'samuel', question: 'What about this knife?', clues: ['knife'] })).at(-1)!.content;
    expect(sam).toMatch(/INTERROGATION: your stress is \d\/5/); expect(sam).toMatch(/points at you: The knife/);
    const lark = buildMessages(ctx({ character: 'lucien', question: 'What about this knife?', clues: ['knife'] })).at(-1)!.content;
    expect(lark).toMatch(/does not point at you/);
    expect(buildMessages(ctx()).at(-1)!.content).not.toMatch(/INTERROGATION/);
  });
  it('the call meter gets stress, trust, a mood word and the evidence named, found or not; Elias gets none', () => {
    const m = callMood({ character: 'samuel', question: 'Liar. Explain the knife.', history: [], clues: [] })!;
    expect(m.confrontedTitle).toBe('The knife'); expect(m.stress).toBeGreaterThanOrEqual(3); expect(['rattled', 'cornered']).toContain(m.mood);
    expect(callMood({ character: 'elias', question: 'hi', history: [], clues: [] })).toBeUndefined();
  });
  it('Elias is told to give the next step when the player is lost (the HUD has no objective)', () => {
    const msg = buildMessages(ctx({ question: 'What should I do now?', objective: 'Search the bookshelf' })).at(-1)!.content;
    expect(msg).toMatch(/Current objective: Search the bookshelf/); expect(msg).toMatch(/sounds lost, tell them the next step/);
  });
});