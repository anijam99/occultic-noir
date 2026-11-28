import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { NARRATOR_VOICE, FLOW, PITCH_CALLOUTS, PITCH_CALLS, PITCH_CARDS, PITCH_CUES, PITCH_DURATION, PITCH_FRAMES, PITCH_LINES, pitchCallout, pitchCamera, pitchPanel } from './pitch';
import { PLAYER_VOICE } from './trailer';
import { CHARACTERS } from './characters';
import { scriptedVoiceLines } from './voiceLines';

describe('Technical Demo', () => {
  it('runs under a minute and the camera path covers it with slow moves', () => {
    expect(PITCH_DURATION).toBeGreaterThanOrEqual(30); expect(PITCH_DURATION).toBeLessThan(60);
    expect(PITCH_FRAMES[0]!.start).toBe(0); expect(PITCH_FRAMES.at(-1)!.end).toBe(PITCH_DURATION);
    for (let i = 1; i < PITCH_FRAMES.length; i++) expect(PITCH_FRAMES[i]!.start).toBe(PITCH_FRAMES[i - 1]!.end);
    for (const f of PITCH_FRAMES) expect(Math.hypot(f.to[0] - f.from[0], f.to[2] - f.from[2]) / (f.end - f.start)).toBeLessThan(.4);
    for (let t = 0; t < PITCH_DURATION; t += .5) expect(pitchCamera(t).position[1]).toBeGreaterThan(1.3);
  });
  it('explains the five innovations in order, each voiced by the narrator as its caption', () => {
    expect(PITCH_CALLOUTS.map(c => c.title)).toEqual(['Look at anything', 'Look at anything', 'Character agents', 'Director agent', 'Interrogation', 'Caching']);
    expect(PITCH_CALLOUTS.map(c => c.focus ? 'focus' : c.loop ? 'loop' : c.stage)).toEqual(['focus', 'focus', 'llm', 'tts', 'stt', 'loop']);
    for (const c of PITCH_CALLOUTS) expect(PITCH_LINES.some(l => l.who === 'narrator' && l.text === c.caption && l.at < c.to && l.until > c.from), c.title).toBe(true);
    expect(PITCH_CARDS).toHaveLength(0);
    expect(FLOW.map(n => n.id)).toEqual(['speak', 'stt', 'llm', 'tts']);
    expect(JSON.stringify(PITCH_CALLOUTS) + JSON.stringify(PITCH_CARDS)).not.toMatch(/round trip/i);
    for (const c of PITCH_CALLOUTS) { expect(c.wire.length).toBeLessThanOrEqual(6); expect(c.wire.join(' ')).not.toMatch(/offline|scripted/i); expect(c.wire.join(' ')).not.toMatch(/Basic (?!•)/); }
    expect(PITCH_CALLOUTS.find(c => c.stage === 'stt')!.wire.join(' ')).toMatch(/Inworld STT/);
    expect(PITCH_CALLOUTS.find(c => c.stage === 'tts')!.wire.join(' ')).toMatch(/\[say /);
    for (const c of PITCH_CALLOUTS) expect(c.caption.split(' ').length).toBeLessThanOrEqual(22);
    for (let i = 1; i < PITCH_CALLOUTS.length; i++) expect(PITCH_CALLOUTS[i]!.from).toBeGreaterThanOrEqual(PITCH_CALLOUTS[i - 1]!.to);
    for (const c of PITCH_CALLOUTS) expect(c.to - c.from).toBeGreaterThanOrEqual(2.99);
    const you = PITCH_LINES.find(l => l.who === 'you')!; expect(pitchCallout(you.at)?.focus?.name).toBe('Sealed study door');
    expect(pitchPanel(PITCH_DURATION - 1)).toBe('end');
  });
  it('shows the in-game call panel during the interrogation, with the shout in the player’s line', () => {
    const c = PITCH_CALLOUTS.find(x => x.title === 'Interrogation')!;
    expect(c.call?.who).toBe('odessa');
    const shout = PITCH_LINES.find(l => l.who === 'you' && l.at >= c.from && l.until <= c.to)!;
    expect(shout.text).toMatch(/^\[shout/);
    expect(c.call!.listen[0]).toBeLessThanOrEqual(shout.at); expect(c.call!.moods[0]!.at).toBeGreaterThanOrEqual(shout.until);
    expect(JSON.stringify(PITCH_LINES) + JSON.stringify(PITCH_CALLOUTS)).not.toMatch(/infinite craft/i);
  });
  it('shows two suspects with their own voices', () => {
    expect(PITCH_CALLS.length).toBeGreaterThanOrEqual(2);
    for (const c of PITCH_CALLS) expect(PITCH_LINES.some(l => l.who === c.who && l.at >= c.from && l.until <= c.to)).toBe(true);
  });
  it('is readable: cards and lines last long enough and never overlap; no voiced "live"', () => {
    for (const c of PITCH_CARDS) expect(c.to - c.from).toBeGreaterThanOrEqual(1.5);
    for (let i = 1; i < PITCH_LINES.length; i++) expect(PITCH_LINES[i]!.at).toBeGreaterThanOrEqual(PITCH_LINES[i - 1]!.until);
    for (const l of PITCH_LINES) expect(l.until - l.at).toBeGreaterThanOrEqual(1.8);
    expect(PITCH_LINES.map(l => l.text).join(' ')).not.toMatch(/\blive\b/i);
    for (const c of PITCH_CUES) expect(c.at).toBeLessThan(PITCH_DURATION);
    expect(NARRATOR_VOICE).not.toBe(CHARACTERS.elias.voiceId);
  });
  it('never gives away the killer, the motive, the confession or the verse', () => {
    const text = [...PITCH_LINES.map(l => l.text), ...PITCH_CARDS.map(c => `${c.title} ${c.sub ?? ''}`), ...PITCH_CALLOUTS.map(c => `${c.title} ${c.caption}`)].join(' ');
    expect(text).not.toMatch(/samuel did|ardent|knife|contract|broker|feather|soul|it was me|salt and|candle and key/i);
  });
  it('every voiced line is queued for `npm run voices` in the right voice', () => {
    const queued = scriptedVoiceLines();
    for (const l of PITCH_LINES) {
      const voice = l.who === 'you' ? PLAYER_VOICE : l.who === 'narrator' ? NARRATOR_VOICE : l.who === 'operator' ? '' : CHARACTERS[l.who].voiceId;
      expect(queued.some(q => q.text === l.text && q.voiceId === voice), l.text).toBe(true);
    }
  });
  it('cinematics never fall back to the browser voice', () => {
    const game = readFileSync(join(process.cwd(), 'src/game/Game.tsx'), 'utf8');
    expect(game).toMatch(/speakCrane\(l\.text,\{browserFallback:false/);
    expect(game).toMatch(/<Play\/>Technical Demo<\/Button>/);
  });
});
