import { describe, expect, it } from 'vitest';
import { freshState, recordTestimony, restoreSave, TESTIMONY_PER_SUSPECT } from './story';

describe('recorded testimony', () => {
  it('keeps each suspect’s latest words, without repeats, and survives a save', () => {
    let s = freshState();
    for (let i = 0; i < 6; i++) s = recordTestimony(s, 'samuel', `line ${i}`);
    s = recordTestimony(s, 'samuel', 'line 5'); s = recordTestimony(s, 'odessa', 'Not sending flowers.'); s = recordTestimony(s, 'odessa', '  ');
    expect(s.testimony!.filter(t => t.who === 'samuel').map(t => t.text)).toEqual(['line 2', 'line 3', 'line 4', 'line 5'].slice(-TESTIMONY_PER_SUSPECT));
    expect(s.testimony!.filter(t => t.who === 'odessa')).toHaveLength(1);
    const back = restoreSave(JSON.parse(JSON.stringify({ ...s, testimony: [...s.testimony!, { who: 'elias', text: 'x' }, 7] })));
    expect(back?.testimony).toEqual(s.testimony);
  });
});
