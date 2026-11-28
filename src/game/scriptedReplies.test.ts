import { describe, expect, it } from 'vitest';
import { followupKind, scriptedReply, type ScriptContext } from './scriptedReplies';

const ctx = (extra: Partial<ScriptContext> = {}): ScriptContext => ({ focusId: null, studyOpen: false, spellKnown: false, clues: [], inspected: ['letters'], calls: [], ...extra });

describe('scripted replies keep the thread of the conversation', () => {
  it('recognises short follow-ups, not fresh questions', () => {
    expect(followupKind('Why him?')).toBe('why');
    expect(followupKind('How come?')).toBe('why');
    expect(followupKind('Are you sure?')).toBe('sure');
    expect(followupKind('What do you mean')).toBe('more');
    expect(followupKind('Why is the study door locked with a gold seal?')).toBeNull();
    expect(followupKind('Who killed you?')).toBeNull();
    expect(scriptedReply('elias', 'Who do you think killed you?', ctx()).intent).toBe('who-killed');
  });
  it('answers "why him?" about Lark after "who killed you?"', () => {
    const first = scriptedReply('elias', 'Who do you think killed you?', ctx());
    expect(first.reply).toMatch(/Lark/);
    const why = scriptedReply('elias', 'Why him?', ctx({ previous: 'Who do you think killed you?' }));
    expect(why.intent).toBe('who-killed:why'); expect(why.reply).toMatch(/Tribunal|joker card/);
    expect(why.reply).not.toBe(first.reply);
  });
  it('follows the story stage: once the knife is found, "why" points away from Lark', () => {
    const why = scriptedReply('elias', 'why?', ctx({ studyOpen: true, clues: ['knife'], previous: 'who killed you' }));
    expect(why.reply).toMatch(/silver/);
  });
  it('without a previous question, a follow-up is just a fresh question', () => {
    expect(scriptedReply('elias', 'Why him?', ctx()).intent).not.toMatch(/:/);
  });
});
