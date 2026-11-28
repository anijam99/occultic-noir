import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CASE_QUESTIONS, clueInfo, clues, suspects, type ClueId } from './story';

describe('casebook wording', () => {
  it('every clue has a short label, one plain sentence and a question it answers', () => {
    for (const id of Object.keys(clues) as ClueId[]) {
      const c = clueInfo[id]; expect(c, id).toBeDefined();
      expect(c.label.split(' ').length).toBeLessThanOrEqual(3);
      expect(c.short.length).toBeLessThan(110);
      expect(CASE_QUESTIONS.map(q => q.id)).toContain(c.section);
    }
  });
  it('a clue only lists people it names outright, so the casebook never solves the case', () => {
    const names: Record<string, RegExp> = { odessa: /odessa/i, samuel: /\bsam\b|samuel/i, lucien: /lark|lucien/i };
    for (const id of Object.keys(clues) as ClueId[]) for (const who of clueInfo[id].mentions ?? []) expect(`${clueInfo[id].short} ${clues[id].detail} ${clues[id].note}`, `${id} → ${who}`).toMatch(names[who]!);
    expect(clueInfo.knife.mentions).toBeUndefined(); expect(clueInfo.feather.mentions).toBeUndefined(); expect(clueInfo.note.mentions).toBeUndefined();
    expect(suspects).toHaveLength(3);
  });
  it('the casebook is organised by who, how and why, with one placeholder only for an empty group and no n-of-m counts, and the HUD shows the evidence', () => {
    const game = readFileSync(join(process.cwd(), 'src/game/Game.tsx'), 'utf8');
    expect(game).toMatch(/CASE_QUESTIONS\.map\(q=>/); expect(game).toMatch(/Nothing Yet/); expect(game).not.toMatch(/Not Found Yet|of \{all\.length\}/);
    expect(game).toMatch(/className="hud-plate evidence-tracker"/); expect(game).not.toMatch(/objective-panel/); expect(game).toMatch(/ask Elias what to do/); expect(game).toMatch(/id===newClue\?'new':''/);
  });
});
