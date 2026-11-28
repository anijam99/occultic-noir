import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SPELL, freshState } from './story';
import { PLAYER_VOICE, RISE, START_POSE, TRAILER_CAPTIONS, TRAILER_CUES, TRAILER_DURATION, TRAILER_FRAMES, TRAILER_SPOKEN, TRAILER_TALK_PROMPT, lookPoint, openingVeil, trailerCamera, trailerShot } from './trailer';
import { scriptedVoiceLines } from './voiceLines';
import { PITCH_CARDS, PITCH_LINES } from './pitch';
import { DEFAULT_VOICE } from './voiceLines';

describe('opening clip', () => {
  it('runs about half a minute and tells one mystery as a spoken scene between you and Elias', () => {
    expect(TRAILER_DURATION).toBeGreaterThanOrEqual(25); expect(TRAILER_DURATION).toBeLessThanOrEqual(40);
    expect([1, 4, 14, 22, 30].map(trailerShot)).toEqual(['black', 'wake', 'door', 'ghost', 'card']);
    const text = TRAILER_SPOKEN.map(l => l.line).join(' ');
    expect(text).toMatch(/Murdered last night/); expect(text).toMatch(/locked my body in there with a spell/); expect(text).toMatch(/card under my front door/); expect(text).toMatch(/At dawn/);
    expect(TRAILER_SPOKEN.filter(l => l.who === 'you').length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < TRAILER_SPOKEN.length; i++) expect(TRAILER_SPOKEN[i]!.at).toBeGreaterThanOrEqual(TRAILER_SPOKEN[i - 1]!.until);
    expect(TRAILER_CAPTIONS.at(-1)!.text).toMatch(/before dawn/);
  });
  it('shows that you play by talking within the first ten seconds, then demonstrates it', () => {
    expect(TRAILER_SPOKEN.find(l => l.who === 'you')!.at).toBeLessThan(10);
    expect(TRAILER_SPOKEN.some(l => l.who === 'elias' && /out loud/.test(l.line))).toBe(true);
    expect(TRAILER_SPOKEN.some(l => l.who === 'you' && l.at >= TRAILER_TALK_PROMPT.from && l.at < TRAILER_TALK_PROMPT.to)).toBe(true);
  });
  it('drops the old quips', () => {
    expect(TRAILER_SPOKEN.map(l => l.line).join(' ')).not.toMatch(/Up\. Up, idiot|Most of me|Assize/);
  });
  it('keeps every caption on screen long enough to read', () => { for (const c of TRAILER_CAPTIONS) expect(c.to - c.from).toBeGreaterThanOrEqual(1.5); });
  it('wakes in first person: dark and blurred on the floor, a blink, then a 1.5 s ease up to eye height', () => {
    expect(trailerCamera(2.5).position[1]).toBeLessThan(.5);
    expect(openingVeil(0).dark).toBeGreaterThan(.9); expect(openingVeil(3).blur).toBeGreaterThan(3);
    expect(openingVeil(4.55).dark).toBeGreaterThan(.9); // the blink
    expect(openingVeil(RISE.start)).toEqual({ dark: 0, blur: 0 });
    expect(RISE.end - RISE.start).toBeGreaterThanOrEqual(1.2); expect(RISE.end - RISE.start).toBeLessThanOrEqual(1.8);
    const y = (s: number) => trailerCamera(s).position[1], mid = (RISE.start + RISE.end) / 2;
    expect(y(mid + .05) - y(mid - .05)).toBeGreaterThan(y(RISE.start + .1) - y(RISE.start)); // eases in
    expect(y(mid + .05) - y(mid - .05)).toBeGreaterThan(y(RISE.end) - y(RISE.end - .1)); // eases out
    expect(y(RISE.end)).toBeCloseTo(1.65, 5);
    for (let t = RISE.end; t < TRAILER_DURATION; t += .5) expect(trailerCamera(t).position[1]).toBeGreaterThan(1.3);
  });
  it('is first person only: no player silhouette anywhere', () => {
    for (const f of TRAILER_FRAMES) expect(Object.keys(f)).not.toContain('investigator');
    const scene = readFileSync(join(process.cwd(), 'src/game/Scene.tsx'), 'utf8');
    expect(scene).not.toMatch(/nvestigator|crane-detective/);
  });
  it('the last frame is exactly the gameplay start pose, so control begins without a snap', () => {
    const end = trailerCamera(TRAILER_DURATION);
    expect(end.position).toEqual(START_POSE.position);
    const look = lookPoint(START_POSE.position, START_POSE.yaw, START_POSE.pitch);
    end.look.forEach((v, i) => expect(v).toBeCloseTo(look[i]!, 6));
    const s = freshState(); expect([s.position[0], 1.65, s.position[1]]).toEqual(START_POSE.position); expect(s.yaw).toBe(START_POSE.yaw);
    const game = readFileSync(join(process.cwd(), 'src/game/Game.tsx'), 'utf8');
    expect(game).toMatch(/api\.current\.yaw=START_POSE\.yaw;api\.current\.pitch=START_POSE\.pitch;/);
  });
  it('the start pose faces the front door and has the card in view', () => {
    const look = lookPoint(START_POSE.position, START_POSE.yaw, START_POSE.pitch);
    expect(look[2]).toBeGreaterThan(START_POSE.position[2]);
    const card = [-2.3, .05, 7.45], dz = card[2]! - START_POSE.position[2], dy = card[1]! - START_POSE.position[1];
    expect(Math.abs(Math.atan2(dy, dz) - START_POSE.pitch)).toBeLessThan(34 * Math.PI / 180);
  });
  it('never spoils the killer, the weapon or the motive', () => {
    const text = [...TRAILER_SPOKEN.map(s => s.line), ...TRAILER_CAPTIONS.map(c => c.text)].join(' ');
    expect(text).not.toMatch(/samuel|ardent|\bsam\b|angel|partner|knife|feather|contract|broker|honey/i);
  });
  it('every line is queued for `npm run voices` in the right voice (yours in the player voice)', () => {
    const queued = scriptedVoiceLines();
    for (const l of TRAILER_SPOKEN) expect(queued.some(q => q.text === l.line && q.voiceId === (l.who === 'you' ? PLAYER_VOICE : DEFAULT_VOICE)), l.line).toBe(true);
  });
});
describe('no cinematic gives away the counter-verse', () => {
  it('the verse and its key phrases never appear in the opening clip or the demo pitch', () => {
    const text = [...TRAILER_SPOKEN.map(s => s.line), ...TRAILER_CAPTIONS.map(c => c.text), ...PITCH_LINES.map(l => l.text), ...PITCH_CARDS.map(c => `${c.title} ${c.sub ?? ''} ${c.keyText ?? ''}`)].join(' ');
    expect(text).not.toContain(SPELL);
    expect(text).not.toMatch(/salt and (by )?silver|candle and key|sealed in the dark|open for me/i);
  });
});
describe('opening clip sound', () => {
  it('schedules every cue inside the clip and quickens the heartbeat', () => {
    for (const c of TRAILER_CUES) { expect(c.at).toBeGreaterThanOrEqual(0); expect(c.at).toBeLessThan(TRAILER_DURATION); }
    const pace = TRAILER_CUES.flatMap(c => 'heartbeat' in c && typeof c.heartbeat === 'number' ? [c.heartbeat] : []);
    expect([...pace].sort((a, b) => b - a)).toEqual(pace);
  });
});
