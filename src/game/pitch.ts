/**
 * "How it works · for judges": a ~41 s annotated breakdown of one conversation turn, distinct from the story
 * opening. Real gameplay shots with callouts for each stage of the pipeline: your voice → Inworld STT → game
 * context → LLM via the Inworld Router → Inworld TTS-2 (one voice per character), then the knowledge gates and
 * the caching / offline fallbacks. No spoilers: no verse, no confession, no killer.
 * New lines are queued for `npm run voices`; until they are recorded they show as subtitles.
 */
import { CHARACTERS, type CharacterId } from './characters';
import { OPERATOR_VOICE } from './operator';
import { PLAYER_VOICE } from './trailer';
import type { GameState } from './story';

export const PITCH_DURATION = 44.3;
type Point = [number, number, number];
/** The pitch narrator's Inworld voice (distinct from Elias's). */
export const NARRATOR_VOICE = 'Hades';

export type PitchSpeaker = 'you' | 'narrator' | 'operator' | CharacterId;
/** `phone` overrides the default (callers are on the phone line; you, Elias, the narrator are not). */
export type PitchLine = { at: number; until: number; who: PitchSpeaker; text: string; phone?: boolean };
export const PITCH_LINES: PitchLine[] = [
  { at: 8.8, until: 10.9, who: 'you', text: 'How do I open this door?' },
  { at: 15.9, until: 19.5, who: 'elias', text: 'Not with fists. With words. Find the right ones.' },
  { at: 21.5, until: 26.8, who: 'odessa', text: 'If this is about the dead detective, I already know. No, I’m not sending flowers.' },
  { at: 27.1, until: 30.8, who: 'lucien', text: 'Somebody killed my detective? Somebody stole my punchline!' },
  { at: 38.5, until: 44.2, who: 'narrator', text: 'Occultic Noir. Talk to the dead. Call the living. Name the killer.' },
];
/** Voice and on-screen name of whoever speaks a cinematic line. */
export const reelVoice = (who: PitchSpeaker) => who === 'you' ? PLAYER_VOICE : who === 'narrator' ? NARRATOR_VOICE : who === 'operator' ? OPERATOR_VOICE : CHARACTERS[who].voiceId;
export const speakerName = (who: PitchSpeaker) => who === 'operator' ? 'Operator' : who === 'you' ? 'You' : who === 'narrator' ? '' : CHARACTERS[who].name;
/** The character or player line shown on screen (the narration is shown as the big card instead). */
export const pitchLine = (s: number, lines: PitchLine[] = PITCH_LINES) => lines.filter((l): l is PitchLine & { who: Exclude<PitchSpeaker, 'narrator'> } => l.who !== 'narrator' && s >= l.at && s < l.until).at(-1);

/** Big centred cards. */
export type PitchCard = { from: number; to: number; title: string; sub?: string; key?: string; keyText?: string };
export const PITCH_CARDS: PitchCard[] = [
];
export const pitchCard = (s: number) => PITCH_CARDS.find(c => s >= c.from && s < c.to);

/** The conversation loop, four nodes on a ring; one lights up at a time and the last step runs the whole ring. */
export type FlowNode = 'speak' | 'stt' | 'llm' | 'tts';
export const FLOW: { id: FlowNode; title: string; sub: string }[] = [
  { id: 'speak', title: 'You speak', sub: 'hold V' },
  { id: 'stt', title: 'Inworld STT', sub: 'inworld-stt-1' },
  { id: 'llm', title: 'LLM', sub: 'Inworld Router · gpt-4o-mini' },
  { id: 'tts', title: 'Inworld TTS-2', sub: 'streamed voice' },
];
/** One step: the lit node, one plain sentence, and a simplified request/response as the debug panel shows it
 * (real endpoints and field names; the key is never shown). `{voice}` is the voice currently speaking. */
export type PitchCallout = { from: number; to: number; stage: FlowNode; loop?: boolean; title: string; caption: string; wire: string[];
  /** Shows the in-game focus prompt instead of the loop: what you look at, and what you can do with it. */
  focus?: { name: string; actions: [string, string][] } };
export const PITCH_CALLOUTS: PitchCallout[] = [
  { from: 5, to: 8.6, stage: 'speak', title: 'Look at anything', caption: 'Open it, inspect it, or ask about it. What you are looking at is sent with your question.', wire: [], focus: { name: 'Sealed study door', actions: [['V', 'Hold to Recite the Counter-Verse'], ['E', 'Look at the Seal']] } },
  { from: 8.6, to: 11.7, stage: 'speak', title: 'You speak', caption: 'Hold V and ask out loud. The game records your question.', wire: [
    'POST /api/public/crane-talk',
    '{ audio: <WAV 16 kHz mono, base64>,',
    '  character: "elias", focusId: "study",',
    '  clues: ["card", "diary"], history: [...] }'] },
  { from: 11.7, to: 14.7, stage: 'stt', title: 'Inworld STT', caption: 'Your voice becomes text.', wire: [
    'POST api.inworld.ai/stt/v1/transcribe',
    'Authorization: Basic •••••',
    '{ modelId: "inworld/inworld-stt-1",',
    '  audioEncoding: "LINEAR16", sampleRateHertz: 16000 }',
    '→ transcript: "How do I open this door?"',
    'measured: 1.3 s median (6 live calls, 28 Nov)'] },
  { from: 14.7, to: 20.7, stage: 'llm', title: 'LLM via Inworld Router', caption: 'It gets his character sheet and what you know, and answers in character.', wire: [
    'POST api.inworld.ai/v1/chat/completions',
    '{ model: "openai/gpt-4o-mini", max_tokens: 150,',
    '  system: Elias’s sheet · focus: sealed study door',
    '          clues: card, diary · confession 🔒 locked }',
    '→ "Not with fists. With words…" · 1.25 s median',
    'fallbacks: mistral-small-latest → claude-haiku-5-5'] },
  { from: 20.7, to: 30.9, stage: 'tts', title: 'Inworld TTS-2', caption: 'Each character answers in their own voice.', wire: [
    'POST /api/public/inworld-tts',
    '→ api.inworld.ai/tts/v1/voice:stream',
    '{ model_id: "inworld-tts-2",',
    '  voice_id: "{voice}" }',
    '→ MP3 chunks, played as they arrive',
    'measured: first audio 0.34 s, whole line 0.77 s'] },
  { from: 30.9, to: 38.3, stage: 'speak', loop: true, title: 'And round again', caption: 'You hear the answer and ask the next question.', wire: [
    'voice cache, checked before Inworld:',
    '  memory → IndexedDB → /voice/<hash>.mp3',
    '  hit:  recorded line plays in 6–52 ms',
    '  miss: Inworld TTS-2 streams it live',
    'same question, same state: LLM reply cached, ~1 ms'] },
];
export const pitchCallout = (s: number) => PITCH_CALLOUTS.find(c => s >= c.from && s < c.to);

/** The three suspects' cards during the voice montage: role first, then name and voice. */
export const PITCH_CALLS: { from: number; to: number; who: Exclude<CharacterId, 'elias'> }[] = [
  { from: 21.3, to: 27, who: 'odessa' }, { from: 27, to: 30.9, who: 'lucien' },
];
export const pitchCaller = (s: number) => PITCH_CALLS.find(c => s >= c.from && s < c.to)?.who;
export const PITCH_VOICE_MONTAGE = { from: 20.7, to: 30.9 };
/** The telephone line filter is on while the callers talk. */
export const PITCH_PHONE = { on: 21.3, off: 30.9 };

/** Overlays: the push-to-talk demo and the end card. */
export type PitchPanel = 'talk' | 'end' | 'black';
export const PITCH_PANELS: { from: number; to: number; panel: PitchPanel }[] = [
  { from: 8.6, to: 20.7, panel: 'talk' }, { from: 38.3, to: PITCH_DURATION, panel: 'end' },
];
export const pitchPanel = (s: number) => PITCH_PANELS.find(p => s >= p.from && s < p.to)?.panel;

export type PitchCue = { at: number; sfx: 'sting' | 'whoosh' | 'ring' | 'pickup' | 'hangup' | 'sealBreak' | 'denied' | 'evidence' };
/** Only in-world sounds: the telephone ringing and being picked up during the calls (no blips on diagram steps). */
export const PITCH_CUES: PitchCue[] = [
  { at: 20.7, sfx: 'ring' }, { at: 21.3, sfx: 'pickup' }, { at: 27, sfx: 'pickup' },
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
  // Then the final object: the sealed study door, held while the prompt shows.
  { start: 5, end: 8.6, hard: true, from: [-2.75, 1.6, -1.9], to: [-2.45, 1.6, -2.15], lookFrom: [0, 1.45, -3.05], lookTo: [0, 1.45, -3.05] },
  { start: 8.6, end: 20.7, from: [-2.45, 1.6, -2.15], to: [-1.9, 1.6, -2.5], lookFrom: [0, 1.45, -3.05], lookTo: [0, 1.45, -3.05] },
  { start: 20.7, end: 30.9, from: [-2.1, 1.64, -2.1], to: [-2.35, 1.6, -2.5], lookFrom: [-2.85, 1.15, -3.8], lookTo: [-2.85, 1.15, -3.8] },
  { start: 30.9, end: 38.3, from: [-1.25, 1.62, -.55], to: [-1.45, 1.6, -1], lookFrom: [-2, 1.8, -4.83], lookTo: [-2.1, 1.75, -4.83] },
  { start: 38.3, end: PITCH_DURATION, from: [-2.6, 1.68, 5.9], to: [-2.6, 1.74, 7.3], lookFrom: [-2.3, 1.45, 1], lookTo: [-2.3, 1.45, 1] },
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
    { from: 5.4, to: 8.5, lines: ['focus: "study" · V → purpose: "spell"', '→ crane-talk transcribes only, no LLM call'] },
  ] };
/** The entry of `list` showing at second `s`. */
export const showing = <T extends { from: number; to: number }>(list: T[], s: number) => list.find(x => s >= x.from && s < x.to);
