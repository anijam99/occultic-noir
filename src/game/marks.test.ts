import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { focusStatus, freshState, inspect, markDiscussed, objectMark } from './story';

describe('telltale on objects you have dealt with', () => {
  it('untouched objects carry no mark', () => {
    const s = freshState();
    expect(objectMark(s, 'letters')).toBeNull(); expect(objectMark(s, 'coat')).toBeNull();
    expect(focusStatus(s, 'coat')).toEqual({ inspected: false, asked: false, evidence: false });
  });
  it('an object that gave a clue gets the evidence mark, a flavour object the plain one', () => {
    let s = inspect(freshState(), 'letters').state;
    s = inspect(s, 'coat').state;
    expect(objectMark(s, 'letters')).toBe('evidence');
    expect(objectMark(s, 'coat')).toBe('inspected');
    expect(focusStatus(s, 'letters')).toMatchObject({ inspected: true, evidence: true });
  });
  it('asking Elias about an object shows up in the focus prompt without inspecting it', () => {
    const s = markDiscussed(freshState(), 'window');
    expect(focusStatus(s, 'window')).toEqual({ inspected: false, asked: true, evidence: false });
    expect(objectMark(s, 'window')).toBeNull();
  });
  it('the scene draws depth-tested marks that the focus raycast ignores, and the prompt shows the ticks', () => {
    const scene = readFileSync(join(process.cwd(), 'src/game/Scene.tsx'), 'utf8');
    expect(scene).toMatch(/<InspectedMarks game=\{game\}\/>/);
    expect(scene).toMatch(/userData=\{\{decorative:true\}\} name="inspect-mark"/);
    expect(scene).not.toMatch(/inspect-mark[^>]*depthTest=\{false\}/);
    const game = readFileSync(join(process.cwd(), 'src/game/Game.tsx'), 'utf8');
    expect(game).toMatch(/Inspected ✓/); expect(game).toMatch(/Asked Elias ✓/); expect(game).toMatch(/Evidence ✓/);
  });
});
