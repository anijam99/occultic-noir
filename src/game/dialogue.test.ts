import { describe, expect, it } from 'vitest';
import { CASE_FILE, INTRO, askAbout, freshState, hint, objective, objects, puzzles } from './story';
const CONTROL_WORDS = /\b(press|hold|click|tap) (F|E|Q|Tab|Shift|Space|Esc|the mouse)\b|\b(WASD|Esc|Spacebar)\b|\[[A-Z]+\]|\b(key|button) to\b/i;
function allLines() {
  const out: string[] = [...INTRO, ...CASE_FILE.premise, CASE_FILE.objective];
  for (const o of Object.values(objects)) out.push(...o.lines, o.followup);
  const walk = (v: unknown) => { if (typeof v === 'string') out.push(v); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
  walk(puzzles);
  const s = freshState();
  for (const extra of [{}, { spellKnown: true }, { studyOpen: true }, { studyOpen: true, clues: ['knife' as const] }]) out.push(hint({ ...s, ...extra }));
  for (const id of Object.keys(objects)) out.push(askAbout(s, id));
  return out.filter(line => typeof line === 'string' && line.length > 3);
}
describe('in-world dialogue', () => {
  it('never mentions controls or keys', () => {
    for (const line of allLines()) expect(line, line).not.toMatch(CONTROL_WORDS);
  });
  it('cold open runs 3 to 5 lines', () => { expect(INTRO.length).toBeGreaterThanOrEqual(3); expect(INTRO.length).toBeLessThanOrEqual(5); });
  it('first objective says where to look', () => { expect(objective(freshState())).toMatch(/front door/i); });
});
