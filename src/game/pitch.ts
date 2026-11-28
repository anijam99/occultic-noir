/**
 * "How it works · for judges": a ~58 s Technical Demo, distinct from the story opening. Real gameplay shots, a
 * narrator (voiced by Inworld TTS-2) and one callout per innovation that makes the world react: what you look at
 * goes into the prompt, every character is an agent with its own sheet, a director agent steers each delivery with
 * TTS-2 tags, interrogations hear your tone of voice, and repeat questions are cached. No spoilers: no verse, no
 * confession, no killer. Lines are recorded by `npm run voices`; until they are, they show as subtitles.
 */
import { CHARACTERS, type CharacterId } from './characters';
import { OPERATOR_VOICE } from './operator';
import { PLAYER_VOICE } from './trailer';
import { TONE_LINES } from './toneLines';
import type { GameState } from './story';

export const PITCH_DURATION = 57.8;
type Point = [number, number, number];
/** The pitch narrator's Inworld voice (distinct from Elias's). */
export const NARRATOR_VOICE = 'Hades';

export type PitchSpeaker = 'you' | 'narrator' | 'operator' | CharacterId;
/** `phone` overrides the default (callers are on the phone line; you, Elias, the narrator are not). */
export type PitchLine = { at: number; until: number; who: PitchSpeaker; text: string; phone?: boolean };
/** The narrator's explanations, one per innovation (shown on screen as each callout's caption). */
export const NARRATION = {
  focus: 'Look at anything. What is in view, and its written details, goes along with your question.',
  agents: 'Every character is its own agent, with a sheet of personality, backstory and lore in its context.',
  director: 'A director agent steers each voice with Inworld TTS-2 tags, shifting with the character and the mood.',
  interrogation: 'Interrogations hear how you speak. Shout, and stress climbs while trust falls.',
  cache: 'Repeat questions hit a cache: no second API call, no second bill.',
};
/** The player's shouted question in the interrogation (the tag is spoken as direction, never read aloud). */
export const SHOUT = '[shout angrily] Where were you on Friday night?';
export const PITCH_LINES: PitchLine[] = [
  { at: .3, until: 6.4, who: 'narrator', text: NARRATION.focus },
  { at: 6.7, until: 8.6, who: 'you', text: 'How do I open this door?' },
  { at: 8.8, until: 13.3, who: 'elias', text: 'Not with fists. With words. Find the right ones.' },
  { at: 13.5, until: 20.2, who: 'narrator', text: NARRATION.agents },
  { at: 20.7, until: 28.9, who: 'narrator', text: NARRATION.director },
  { at: 29.5, until: 33.3, who: 'lucien', text: 'Somebody killed my detective? Somebody stole my punchline!' },
  { at: 33.5, until: 39.4, who: 'narrator', text: NARRATION.interrogation },
  // A TTS-2 steering tag makes the player shout; subtitles show the plain words (plainSpeech).
  { at: 39.6, until: 41.9, who: 'you', text: SHOUT },
  { at: 42.1, until: 46.1, who: 'odessa', text: TONE_LINES.odessaHangUp },
  { at: 46.4, until: 51.7, who: 'narrator', text: NARRATION.cache },
  { at: 51.9, until: 57.6, who: 'narrator', text: 'Occultic Noir. Talk to the dead. Call the living. Name the killer.' },
];
/** Voice and on-screen name of whoever speaks a cinematic line. */
export const reelVoice = (who: PitchSpeaker) => who === 'you' ? PLAYER_VOICE : who === 'narrator' ? NARRATOR_VOICE : who === 'operator' ? OPERATOR_VOICE : CHARACTERS[who].voiceId;
export const speakerName = (who: PitchSpeaker) => who === 'operator' ? 'Operator' : who === 'you' ? 'You' : who === 'narrator' ? '' : CHARACTERS[who].name;
/** The character or player line shown on screen (the narration is shown as the callout caption instead). */
export const pitchLine = (s: number, lines: PitchLine[] = PITCH_LINES) => lines.filter((l): l is PitchLine & { who: Exclude<PitchSpeaker, 'narrator'> } => l.who !== 'narrator' && s >= l.at && s < l.until).at(-1);

/** Big centred cards. */
export type PitchCard = { from: number; to: number; title: string; sub?: string; key?: string; keyText?: string };
export const PITCH_CARDS: PitchCard[] = [
];
export const pitchCard = (s: number) => PITCH_CARDS.find(c => s >= c.from && s < c.to);

/** The conversation loop, four nodes on a ring; each innovation lights the node it lives in. */
export type FlowNode = 'speak' | 'stt' | 'llm' | 'tts';
export const FLOW: { id: FlowNode; title: string; sub: string }[] = [
  { id: 'speak', title: 'You speak', sub: 'hold V' },
  { id: 'stt', title: 'Inworld STT', sub: 'inworld-stt-1 · tone' },
  { id: 'llm', title: 'LLM', sub: 'character agents' },
  { id: 'tts', title: 'Inworld TTS-2', sub: 'director tags' },
];
/** One step: the lit node, its title, the narrator's sentence, and a simplified view of the code behind it
 * (real function and field names; the key is never shown). `{voice}` is the voice currently speaking. */
export type PitchCallout = { from: number; to: number; stage: FlowNode; loop?: boolean; title: string; caption: string; wire: string[];
  /** Shows the in-game focus prompt instead of the loop: what you look at, and what you can do with it (no name: caption only). */
  focus?: { name: string; actions: [string, string][] };
  /** Shows the in-game call panel and interrogation meter instead of the loop: `listen` is when V is held, and the
   * meter shows each mood from its time on (as the server's callMood computes it). */
  call?: { who: Exclude<CharacterId, 'elias'>; listen: [number, number]; moods: { at: number; stress: number; trust: number; mood: string }[] } };
export const PITCH_CALLOUTS: PitchCallout[] = [
  { from: 0, to: 5, stage: 'speak', title: 'Look at anything', caption: NARRATION.focus, wire: [], focus: { name: '', actions: [] } },
  { from: 5, to: 13.3, stage: 'speak', title: 'Look at anything', caption: NARRATION.focus, wire: [], focus: { name: 'Sealed study door', actions: [['V', 'Hold to Recite the Counter-Verse'], ['E', 'Look at the Seal']] } },
  { from: 13.3, to: 20.5, stage: 'llm', title: 'Character agents', caption: NARRATION.agents, wire: [
    'characters.ts · lucien: {',
    '  personality: "a 212-year-old vampire…",',
    '  knows: [...], secrets: [...], rules: [...] }',
    '→ the system prompt of whoever answers',
    'agents: Elias · Odessa · Samuel · Lucien',
    'Inworld Router → gpt-4o-mini · 150 tokens'] },
  { from: 20.5, to: 33.3, stage: 'tts', title: 'Director agent', caption: NARRATION.director, wire: [
    'directSpeech(reply, "lucien", { stress: 1 })',
    '→ "[say theatrically with playful menace]',
    '   Somebody killed my detective? …"',
    'stress 4+: [say manically with a fast pace]',
    `→ Inworld TTS-2 · voice "${CHARACTERS.lucien.voiceId}"`,
    'subtitles keep the plain words'] },
  { from: 33.3, to: 46.2, stage: 'stt', title: 'Interrogation', caption: NARRATION.interrogation, wire: [
    'Inworld STT → transcript',
    'tone: "loud", measured from your recording',
    'callMood → stress 3/5 · trust 0/5 · rattled',
    'her prompt: lie when calm, crack under stress',
    'Odessa, shouted at: she hangs up'],
    call: { who: 'odessa', listen: [39.5, 41.9], moods: [{ at: 42, stress: 3, trust: 0, mood: 'rattled' }] } },
  { from: 46.2, to: 51.9, stage: 'speak', loop: true, title: 'Caching', caption: NARRATION.cache, wire: [
    'reply cache key: who · question · focus ·',
    '  clues · tone · stress and trust',
    '  hit: same answer, no LLM call, ~1 ms',
    'voice: memory → IndexedDB → /voice/<hash>.mp3',
    '  → edge cache → Inworld TTS-2 on a miss',
    '  recorded line plays in 6–52 ms'] },
];
export const pitchCallout = (s: number) => PITCH_CALLOUTS.find(c => s >= c.from && s < c.to);

/** The two suspects' cards while they are on the line: role first, then name and voice. */
export const PITCH_CALLS: { from: number; to: number; who: Exclude<CharacterId, 'elias'> }[] = [
  { from: 29.3, to: 33.3, who: 'lucien' }, { from: 33.3, to: 46.2, who: 'odessa' },
];
export const pitchCaller = (s: number) => PITCH_CALLS.find(c => s >= c.from && s < c.to)?.who;
export const PITCH_VOICE_MONTAGE = { from: 20.5, to: 46.2 };
/** The telephone line filter is on while the callers talk. */
export const PITCH_PHONE = { on: 29.3, off: 46.2 };

/** Overlays: the end card. */
export type PitchPanel = 'talk' | 'end' | 'black';
export const PITCH_PANELS: { from: number; to: number; panel: PitchPanel }[] = [
  { from: 51.9, to: PITCH_DURATION, panel: 'end' },
];
export const pitchPanel = (s: number) => PITCH_PANELS.find(p => s >= p.from && s < p.to)?.panel;

export type PitchCue = { at: number; sfx: 'sting' | 'whoosh' | 'ring' | 'pickup' | 'hangup' | 'sealBreak' | 'denied' | 'evidence' };
/** Only in-world sounds: the telephone ringing, being picked up, and Odessa hanging up. */
export const PITCH_CUES: PitchCue[] = [
  { at: 28.9, sfx: 'ring' }, { at: 29.3, sfx: 'pickup' }, { at: 33.3, sfx: 'pickup' }, { at: 46.2, sfx: 'hangup' },
];

/** `hard`: a montage cut (no fade through black into this shot). */
export type Frame = { start: number; end: number; from: Point; to: Point; lookFrom: Point; lookTo: Point; hard?: boolean };
/** First-person gameplay shots under the callouts. */
export const PITCH_FRAMES: Frame[] = [
  // Opening montage: quick hard cuts of things being opened and found.
  { start: 0, end: 1, hard: true, from: [-4.2, 1.62, 2.85], to: [-4.3, 1.6, 2.95], lookFrom: [-4.95, 1.15, 4.4], lookTo: [-4.95, 1.15, 4.4] },
  { start: 1, end: 2, hard: true, from: [1.55, 1.45, 1.2], to: [1.45, 1.42, 1.28], lookFrom: [.62, .95, 1.3], lookTo: [.62, .95, 1.3] },
  { start: 2, end: 3, hard: true, from: [-.45, 1.62, 5.55], to: [-.55, 1.6, 5.6], lookFrom: [-1.15, 1.55, 5.6], lookTo: [-1.15, 1.55, 5.6] },
  { start: 3, end: 4, hard: true, from: [-2.6, 1.55, 6.65], to: [-2.55, 1.45, 6.8], lookFrom: [-2.3, .08, 7.45], lookTo: [-2.3, .08, 7.45] },
  { start: 4, end: 5, hard: true, from: [3.45, 1.6, .7], to: [3.6, 1.6, .78], lookFrom: [5, 1.3, .78], lookTo: [5, 1.3, .78] },
  // Then the final object: the sealed study door, held while the prompt shows and Elias answers.
  { start: 5, end: 8.6, hard: true, from: [-2.75, 1.6, -1.9], to: [-2.45, 1.6, -2.15], lookFrom: [0, 1.45, -3.05], lookTo: [0, 1.45, -3.05] },
  { start: 8.6, end: 13.3, from: [-2.45, 1.6, -2.15], to: [-1.9, 1.6, -2.5], lookFrom: [0, 1.45, -3.05], lookTo: [0, 1.45, -3.05] },
  { start: 13.3, end: 20.5, from: [-1.25, 1.62, -.55], to: [-1.45, 1.6, -1], lookFrom: [-2, 1.8, -4.83], lookTo: [-2.1, 1.75, -4.83] },
  // The telephone, through the director and the interrogation.
  { start: 20.5, end: 33.3, from: [-2.1, 1.64, -2.1], to: [-2.35, 1.6, -2.5], lookFrom: [-2.85, 1.15, -3.8], lookTo: [-2.85, 1.15, -3.8] },
  { start: 33.3, end: 46.2, from: [-2.35, 1.6, -2.5], to: [-2.15, 1.62, -2.3], lookFrom: [-2.85, 1.15, -3.8], lookTo: [-2.85, 1.15, -3.8] },
  { start: 46.2, end: PITCH_DURATION, from: [-2.6, 1.68, 5.9], to: [-2.6, 1.74, 7.3], lookFrom: [-2.3, 1.45, 1], lookTo: [-2.3, 1.45, 1] },
];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const point = (a: Point, b: Point, t: number): Point => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const ease = (t: number) => t * t * (3 - 2 * t);
export type CameraPose = { position: Point; look: Point };
/** A camera path from shots: each eases from its start to its end pose. */
export type CameraPath = ((seconds: number) => CameraPose) & { shotEnd: (seconds: number) => number; cuts: number[] };
export function makeCamera(frames: Frame[]): CameraPath {
  const shot = (s: number) => frames.find(x => s >= x.start && s < x.end) ?? frames[frames.length - 1]!;
  const pose = (seconds: number): CameraPose => {
    const f = shot(seconds);
    const t = ease(Math.max(0, Math.min(1, (seconds - f.start) / (f.end - f.start))));
    return { position: point(f.from, f.to, t), look: point(f.lookFrom, f.lookTo, t) };
  };
  // A cut is a shot that starts somewhere other than where the last one ended.
  const cuts = frames.slice(1).filter((f, i) => !f.hard && Math.hypot(f.from[0] - frames[i]!.to[0], f.from[2] - frames[i]!.to[2]) > .05).map(f => f.start);
  return Object.assign(pose, { shotEnd: (s: number) => shot(s).end, cuts });
}
export const pitchCamera = makeCamera(PITCH_FRAMES);

/** Montage beats of the Technical Demo opening: when each object opens or is picked up. */
const MONTAGE_BEATS: { at: number; id: string; open: boolean }[] = [
  { at: .05, id: 'icebox', open: true }, { at: 1.05, id: 'lockbox', open: true }, { at: 2.05, id: 'cabinet', open: true }, { at: 3.1, id: 'letters', open: false }, { at: 4.05, id: 'wardrobe', open: true },
];
/** A cinematic played by the 'pitch' mode: the Technical Demo, or the game trailer (trailerReel.ts). */
export type Reel = {
  id: 'tech' | 'trailer'; duration: number; lines: PitchLine[]; cards: PitchCard[]; callouts: PitchCallout[];
  calls: { from: number; to: number; who: Exclude<CharacterId, 'elias'> }[]; panels: { from: number; to: number; panel: PitchPanel }[];
  cues: PitchCue[]; phone?: { on: number; off: number }; camera: CameraPath;
  /** Optional world state shown while it plays (marks, open doors); `phase` counts the montage beats so far. */
  world?: (g: GameState, phase: number) => GameState; phase?: (s: number) => number;
  /** "Evidence added" toasts shown over the picture. */
  toasts?: { from: number; to: number; title: string; text: string }[];
  /** Props that swing open at given moments (read by the scene each frame). */
  opens?: { at: number; id: string }[];
  /** Small technical readouts shown during the montage. */
  chips?: { from: number; to: number; lines: [string, string] }[];
};
export const TECH_REEL: Reel = { id: 'tech', duration: PITCH_DURATION, lines: PITCH_LINES, cards: PITCH_CARDS, callouts: PITCH_CALLOUTS, calls: PITCH_CALLS, panels: PITCH_PANELS, cues: PITCH_CUES, phone: PITCH_PHONE, camera: pitchCamera,
  // The montage: each prop swings open as its shot starts (through the scene's ref, no re-render).
  opens: MONTAGE_BEATS.filter(b => b.open).map(b => ({ at: b.at, id: b.id })),
  toasts: [{ from: 3.15, to: 4.7, title: 'Evidence Added', text: 'Joker Card' }],
  // What the game does on each interaction, as the debug panel would log it (real function and field names).
  chips: [
    { from: .1, to: 1, lines: ['toggleOpen("icebox")', '→ opened: ["icebox"] · focusId: "icebox"'] },
    { from: 1.1, to: 2, lines: ['inspect("lockbox")', '→ inspected += "lockbox" · Elias line, recorded voice'] },
    { from: 2.1, to: 3, lines: ['toggleOpen("cabinet")', '→ opened: 3 objects · saved with the game'] },
    { from: 3.1, to: 4, lines: ['inspect("letters")', '→ clues: ["card"] · sent with every question'] },
    { from: 4.1, to: 5, lines: ['toggleOpen("wardrobe")', '→ opened: 4 objects · casebook: Joker Card'] },
    { from: 8.7, to: 13.2, lines: ['prompt += focus: Sealed study door', '+ its hand-written facts · clues'] },
  ] };
/** The entry of `list` showing at second `s`. */
export const showing = <T extends { from: number; to: number }>(list: T[], s: number) => list.find(x => s >= x.from && s < x.to);
