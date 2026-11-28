import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { allScriptedLines, scriptedReply, type ScriptContext } from './scriptedReplies';
import { accuse, freshState, heardMotive, heardSuspect, inspect, markCalled, objective, recite, SPELL, type GameState } from './story';
import { nearStudyDoor, STUDY_DOOR } from './world';
import { isCannedLine, scriptedAnswer } from './craneBrain';
import { scriptedVoiceLines } from './voiceLines';
import { CHARACTERS } from './characters';
import { useCraneVoice, type TalkResult, type TalkSnapshot } from '@/hooks/useCraneVoice';

const ctx = (extra: Partial<ScriptContext> = {}): ScriptContext => ({ focusId: null, studyOpen: false, spellKnown: false, clues: [], inspected: [], calls: [], ...extra });

describe('scripted replies (no LLM)', () => {
  it('gives the stage hint when asked for help', () => {
    expect(scriptedReply('elias', 'help, what do I do?', ctx()).reply).toMatch(/front door/);
    expect(scriptedReply('elias', 'what now', ctx({ inspected: ['letters'], clues: ['card'] })).reply).toMatch(/green book/);
    expect(scriptedReply('elias', 'I am stuck', ctx({ spellKnown: true, inspected: ['letters'] })).reply).toMatch(/study door/);
  });
  it('never recites the counter-verse and never names Samuel without proof', () => {
    for (const list of Object.values(allScriptedLines())) for (const l of list) expect(l).not.toContain('By salt and by silver');
    expect(scriptedReply('elias', 'I think Sam did it', ctx({ studyOpen: true, clues: ['knife'] })).reply).toMatch(/hunch/);
    expect(scriptedReply('elias', 'I think Sam did it', ctx({ studyOpen: true, clues: ['knife', 'contract', 'photo'], confirmationAllowed: true })).reply).toMatch(/The kid/);
  });
  it('Samuel confesses only when allowed, in two lines', () => {
    expect(scriptedReply('samuel', 'You killed him with your knife', ctx({ clues: ['knife'] })).reply).not.toMatch(/It was me/);
    const yes = scriptedReply('samuel', 'You killed him with your knife', ctx({ clues: ['knife', 'note'], confessionAllowed: true })).reply;
    expect(yes.split('\n')).toHaveLength(2); expect(yes).toMatch(/It was me/);
  });
  it('the canned "line crackled" lines are recognised so they can be replaced', () => {
    expect(isCannedLine('I lost you somewhere between the living and the dead. Again.')).toBe(true);
    expect(isCannedLine(scriptedAnswer('elias', 'hello', { focusId: null, studyOpen: false, spellKnown: false, clues: [], inspected: [], calls: [] }))).toBe(false);
  });
  it('every scripted line is queued for `npm run voices` in its speaker’s voice', () => {
    const queued = scriptedVoiceLines();
    for (const [who, list] of Object.entries(allScriptedLines())) for (const text of list)
      expect(queued.some(l => l.text === text && l.voiceId === CHARACTERS[who as keyof typeof CHARACTERS].voiceId), text).toBe(true);
  });
});

describe('study door verse', () => {
  it('counts anywhere in the living room within 3 m of the door, without aiming at it', () => {
    expect(nearStudyDoor(STUDY_DOOR[0] - 1.5, STUDY_DOOR[1] + .5)).toBe(true);
    expect(nearStudyDoor(-2.8, -2)).toBe(true);
    expect(nearStudyDoor(-3.3, 2)).toBe(false); // across the room
    expect(nearStudyDoor(1, -3)).toBe(false); // inside the study
    const game = read('src/game/Game.tsx');
    expect(game).toMatch(/focus==='study'\|\|atStudyDoor\(\)\)\)\{voice\.beginListening\('study','spell'\)/);
    expect(game).toMatch(/spellMatches\(r\.transcript\)\)\{if\(atStudyDoor\(\)\)\{onSpellHeard/);
  });
  it('the recited verse opens the seal', () => {
    expect(recite({ ...freshState(), spellKnown: true }, SPELL).opened).toBe(true);
  });
});

const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');

describe('objectives follow the story order', () => {
  it('looking at the overcoat does not skip the card', () => {
    const s = inspect(freshState(), 'coat').state;
    expect(objective(s)).toMatch(/card under the front door/);
    expect(objective(inspect(s, 'letters').state)).toMatch(/spell sealing the study/);
  });
});

describe('a full game with Inworld unreachable', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('reaches the released ending', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))));
    let g: GameState = freshState();
    const results: TalkResult[] = [];
    const snap = (): TalkSnapshot => ({ focusId: null, room: 'LIVING ROOM', objective: objective(g), clues: g.clues, discussed: [], calls: g.calls, notes: {}, studyOpen: g.studyOpen, spellKnown: g.spellKnown, inspected: g.inspected });
    const { result } = renderHook(() => useCraneVoice(snap, r => results.push(r)));
    const ask = async (text: string, purpose: 'talk' | 'spell' = 'talk', who: 'elias' | 'samuel' = 'elias') => {
      const n = results.length;
      act(() => { result.current.sendText(text, null, purpose, who); });
      await waitFor(() => expect(results.length).toBe(n + 1), { timeout: 4000 });
      return results[n]!;
    };

    g = inspect(g, 'letters').state;
    expect((await ask('what do I do now?')).reply).toMatch(/green book/);
    g = inspect(g, 'lore').state;
    const spoken = await ask(SPELL, 'spell');
    expect(spoken.error).toBeUndefined();
    const opened = recite(g, spoken.transcript); expect(opened.opened).toBe(true); g = opened.state;
    for (const id of ['body', 'books', 'note', 'portrait', 'feather']) g = inspect(g, id).state;
    g = markCalled(g, 'samuel');
    const confession = await ask('Samuel, you killed him with your knife', 'talk', 'samuel');
    expect(confession.error).toBeUndefined();
    expect(confession.reply.split('\n')).toHaveLength(2);
    expect(confession.reply).toMatch(/It was me/);
    expect((await ask('I think Sam did it, he wanted to save my soul from the contract')).reply).toMatch(/The kid/);
    expect(heardSuspect('Samuel Ardent')).toBe('samuel');
    expect(heardMotive('to save his soul from the Broker')).toBe('soul');
    g = accuse(g, 'samuel', ['knife', 'contract'], 'soul');
    expect(g.ending).toBe('released');
    expect(results.every(r => !r.error)).toBe(true);
  }, 20000);
});
