import { describe, expect, it } from 'vitest';
import { TRAILER_REEL as R } from './trailerReel';
import { reelVoice, showing } from './pitch';
import { SHOWDOWN } from './showdown';
import { spellWordCount, freshState } from './story';
import { scriptedVoiceLines } from './voiceLines';

describe('game trailer reel', () => {
  it('runs 50–60 s with readable, non-overlapping lines and a camera that covers it', () => {
    expect(R.duration).toBeGreaterThanOrEqual(50); expect(R.duration).toBeLessThanOrEqual(60);
    for (let i = 1; i < R.lines.length; i++) expect(R.lines[i]!.at).toBeGreaterThanOrEqual(R.lines[i - 1]!.until);
    for (const l of R.lines) { expect(l.until - l.at).toBeGreaterThanOrEqual(1.3); expect(l.text.trim()).not.toBe(''); }
    for (let t = 0; t < R.duration; t += .5) expect(R.camera(t).position[1]).toBeGreaterThan(1.3);
    expect(showing(R.panels, R.duration - 1)?.panel).toBe('end'); expect(showing(R.panels, 45)?.panel).toBe('black');
  });
  it('never speaks the counter-verse or the confession; it cuts to black after "Your knife."', () => {
    for (const l of R.lines) expect(spellWordCount(l.text), l.text).toBeLessThan(2);
    const all = R.lines.map(l => l.text).join(' ');
    for (const c of Object.values(SHOWDOWN.crack)) expect(all).not.toContain(c!);
    const knife = R.lines.find(l => l.text === 'Your knife.')!; expect(showing(R.panels, knife.until + .3)?.panel).toBe('black');
  });
  it('every line is queued for `npm run voices` in its speaker’s voice', () => {
    const q = scriptedVoiceLines();
    for (const l of R.lines) expect(q.some(x => x.text === l.text && x.voiceId === reelVoice(l.who)), l.text).toBe(true);
  });
  it('shows evidence marks and the open icebox while it plays', () => {
    const w = R.world!(freshState(), 0);
    expect(w.inspected).toContain('portrait'); expect(w.clues).toContain('photo'); expect(w.opened).toContain('icebox');
  });
});
