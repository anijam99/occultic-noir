/**
 * Opening clip (~36 s), first person only: a short spoken scene between you and the ghost of Elias that sets
 * up the one mystery (a detective murdered in his own sealed study, his memory of the killer taken, judged at
 * dawn) and shows within seconds that the characters talk back. It ends on the gameplay start pose, facing the card
 * under the front door, so control begins with no cut and no snap.
 * New lines are queued for `npm run voices`; until they are recorded the clip shows them as subtitles.
 */
export const TRAILER_DURATION = 36;
/** The player's voice in cinematics only (in play, the player is you). */
export const PLAYER_VOICE = 'Edward';
export type TrailerShot = 'black' | 'wake' | 'door' | 'ghost' | 'card';
export const TRAILER_BEATS: { shot: TrailerShot; start: number }[] = [
  { shot: 'black', start: 0 }, { shot: 'wake', start: 2 }, { shot: 'door', start: 12 }, { shot: 'ghost', start: 20.4 }, { shot: 'card', start: 26 },
];
export type TrailerLine = { at: number; until: number; who: 'elias' | 'you'; line: string };
/** The scene, in order. Elias is the ghost you hear; your lines are spoken too, in PLAYER_VOICE. */
export const TRAILER_SPOKEN: readonly TrailerLine[] = [
  { at: 2.2, until: 5.6, who: 'elias', line: 'Easy. You hit your head. I’m the ghost you’re hearing.' },
  { at: 5.8, until: 7.4, who: 'you', line: 'Who… who’s there?' },
  { at: 7.6, until: 11.9, who: 'elias', line: 'Elias Crane. Detective. Murdered last night, in my own study.' },
  { at: 12.1, until: 17.6, who: 'elias', line: 'Someone locked my body in there with a spell. And took my memory of who did it.' },
  { at: 17.8, until: 20.3, who: 'you', line: 'How am I supposed to find a killer?' },
  { at: 20.5, until: 23.8, who: 'elias', line: 'You talk. I listen. Ask me anything, out loud.' },
  { at: 24.2, until: 25.9, who: 'you', line: 'Where do I start?' },
  { at: 26.1, until: 29.8, who: 'elias', line: 'Somebody slid a card under my front door. Start there.' },
  { at: 30, until: 34.2, who: 'elias', line: 'At dawn my soul is judged. Without a name, I’m lost forever.' },
];
export const trailerLine = (s: number) => TRAILER_SPOKEN.find(l => s >= l.at && s < l.until);
export type TrailerCaption = { from: number; to: number; text: string };
export const TRAILER_CAPTIONS: TrailerCaption[] = [
  { from: .2, to: 2, text: 'New York, 1936.' },
  { from: 34.2, to: 36, text: 'Find his killer before dawn.' },
];
export const trailerCaption = (s: number) => TRAILER_CAPTIONS.find(c => s >= c.from && s < c.to);
/** The push-to-talk prompt, shown big while "you" demonstrate it. */
export const TRAILER_TALK_PROMPT = { from: 23.8, to: 26 };

type Point = [number, number, number];
/** Where play begins: in the entry hall, facing the front door, looking down at the card on the floor. */
export const START_POSE = { position: [-2.6, 1.65, 6.3] as Point, yaw: Math.PI, pitch: -.55 };
/** The point a camera at `position` with this yaw and pitch looks at (same convention as the gameplay camera, rotation order YXZ). */
export function lookPoint(position: Point, yaw: number, pitch: number, distance = 2): Point {
  return [position[0] - Math.sin(yaw) * Math.cos(pitch) * distance, position[1] + Math.sin(pitch) * distance, position[2] - Math.cos(yaw) * Math.cos(pitch) * distance];
}
const START_LOOK = lookPoint(START_POSE.position, START_POSE.yaw, START_POSE.pitch);
/** Waking on the floor starts after the black title card. */
const WAKE = 2;
/** Getting up off the floor: one ease-in-out, about 1.5 s. */
export const RISE = { start: 7.6, end: 9.1 };
/** Lying on the floor, looking up at the ceiling beam over the entry hall. */
const FLOOR: Point = [-2.6, .28, 6.5], FLOOR_LOOK: Point = [-2.6, 2.4, 5.2];
const STAND: Point = [-2.6, 1.65, 6.3], STAND_LOOK: Point = [-2.6, 1.55, 3];
/** From the hallway, the gold glow of the sealed study at the far end of the flat. */
const DOOR_FAR: Point = [0, 1.45, -3.05];

type ShotFrame = { start: number; end: number; from: Point; to: Point; lookFrom: Point; lookTo: Point };
export const TRAILER_FRAMES: ShotFrame[] = [
  { start: 0, end: WAKE, from: FLOOR, to: FLOOR, lookFrom: FLOOR_LOOK, lookTo: FLOOR_LOOK },
  // On the floor: dark and blurred (see openingVeil), a slow drift while Elias talks.
  { start: WAKE, end: RISE.start, from: FLOOR, to: [-2.6, .3, 6.45], lookFrom: FLOOR_LOOK, lookTo: [-2.55, 2.3, 5] },
  // Get up: floor to standing eye height, looking into the flat.
  { start: RISE.start, end: RISE.end, from: [-2.6, .3, 6.45], to: STAND, lookFrom: [-2.55, 2.3, 5], lookTo: STAND_LOOK },
  // Turn towards the glow of the sealed study.
  { start: RISE.end, end: 12, from: STAND, to: [-2.5, 1.65, 5.9], lookFrom: STAND_LOOK, lookTo: DOOR_FAR },
  // The sealed study door, his body behind it.
  { start: 12, end: 20.4, from: [-2.45, 1.6, -2.15], to: [-1.95, 1.6, -2.45], lookFrom: [0, 1.45, -3.05], lookTo: [0, 1.45, -3.05] },
  // His ghost by the record cabinet: "You talk. I listen."
  { start: 20.4, end: 26, from: [-2.95, 1.62, 3.3], to: [-2.7, 1.6, 2.9], lookFrom: [-1.05, 1.3, 1.1], lookTo: [-1.05, 1.35, 1.1] },
  // Back where you woke: from the front door down to the card, ending on the start pose.
  { start: 26, end: 33.5, from: START_POSE.position, to: START_POSE.position, lookFrom: [-2.55, 1.75, 8.3], lookTo: START_LOOK },
  { start: 33.5, end: TRAILER_DURATION, from: START_POSE.position, to: START_POSE.position, lookFrom: START_LOOK, lookTo: START_LOOK },
];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const point = (a: Point, b: Point, t: number): Point => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const smooth = (t: number) => t * t * (3 - 2 * t);
export function trailerShot(seconds: number): TrailerShot {
  let shot: TrailerShot = 'black';
  for (const b of TRAILER_BEATS) if (seconds >= b.start) shot = b.shot;
  return shot;
}
export function trailerCamera(seconds: number): { position: Point; look: Point } {
  const f = TRAILER_FRAMES.find(frame => seconds >= frame.start && seconds < frame.end) ?? TRAILER_FRAMES[TRAILER_FRAMES.length - 1]!;
  const t = smooth(Math.max(0, Math.min(1, (seconds - f.start) / (f.end - f.start))));
  return { position: point(f.from, f.to, t), look: point(f.lookFrom, f.lookTo, t) };
}
/** Waking up: how dark (0..1) and how blurred (px) the view is. Black under the title card, a slow open, one blink, clear before you stand. */
export function openingVeil(seconds: number): { dark: number; blur: number } {
  if (seconds < WAKE) return { dark: 1, blur: 7 };
  if (seconds >= RISE.start) return { dark: 0, blur: 0 };
  const s = seconds - WAKE, clamp = (v: number) => Math.max(0, Math.min(1, v));
  const open = clamp(s / 1.6);
  const blink = s > 2.3 && s < 2.8 ? 1 - Math.abs(s - 2.55) / .25 : 0;
  const clear = clamp((s - 2.6) / 1.2);
  return { dark: clamp(Math.max(1 - open * .75 - clear * .25, blink)), blur: (1 - clear) * 7 };
}
/** Sound: a slow heartbeat that quickens, a ticking clock, a whoosh on each cut and a sting when the study appears. */
export type TrailerCue =
  | { at: number; sfx: 'sting' | 'whoosh' | 'bookOpen' | 'bookClose' | 'evidence' | 'sealBreak' | 'ring' }
  | { at: number; heartbeat: number | null } | { at: number; clock: number | null } | { at: number; swell: true };
export const TRAILER_CUES: TrailerCue[] = [
  { at: 0, heartbeat: 900 }, { at: 0, clock: 600 },
  { at: 12, sfx: 'whoosh' }, { at: 12, sfx: 'sting' }, { at: 12, heartbeat: 760 }, { at: 12, clock: 500 },
  { at: 20.4, sfx: 'whoosh' }, { at: 20.4, heartbeat: 660 },
  { at: 26, sfx: 'whoosh' }, { at: 26, heartbeat: 580 }, { at: 30, clock: 380 },
  { at: 34.2, heartbeat: null }, { at: 34.2, clock: null }, { at: 34.2, sfx: 'sting' }, { at: 34.4, swell: true },
];
