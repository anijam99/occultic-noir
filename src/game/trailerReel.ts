/**
 * The game trailer (minute one of the submission video, `CAPTURE_ONLY=trailer npm run capture:demo`): ~55 s of story,
 * no tutorials. The sealed study (never the verse), the apartment with its evidence marks, asking Elias about the card,
 * the operator putting you through to Odessa (who hangs up when you shout), the showdown with Samuel cut to black
 * before the confession, then the title card. Played with the Technical Demo's engine; opened from the title screen
 * only with `?reel=trailer`. Most lines are already recorded game lines; the player's lines use PLAYER_VOICE.
 */
import { objects, freshState, type GameState } from './story';
import { CHARACTERS } from './characters';
import { OPERATOR } from './operator';
import { SHOWDOWN } from './showdown';
import { TONE_LINES } from './toneLines';
import { TRAILER_SPOKEN } from './trailer';
import { makeCamera, type Reel } from './pitch';

const spoken = (i: number) => TRAILER_SPOKEN[i]!.line;
const sealLine = TRAILER_SPOKEN.find(l => /locked my body/.test(l.line))?.line ?? spoken(3);
const dawnLine = TRAILER_SPOKEN.find(l => /At dawn/.test(l.line))?.line ?? spoken(8);

export const TRAILER_REEL: Reel = {
  id: 'trailer',
  duration: 55,
  lines: [
    { at: .6, until: 5.6, who: 'elias', text: sealLine },
    { at: 6.4, until: 11.6, who: 'elias', text: dawnLine },
    { at: 12.4, until: 14.2, who: 'you', text: 'Who left this card?' },
    { at: 14.6, until: 19.6, who: 'elias', text: objects['letters']!.followup },
    { at: 20.4, until: 22, who: 'operator', text: OPERATOR.greet },
    { at: 22.2, until: 24, who: 'you', text: 'Get me Odessa Vane.' },
    { at: 24.4, until: 29, who: 'odessa', text: CHARACTERS.odessa.greeting ?? '' },
    { at: 29.2, until: 30.8, who: 'you', text: 'Did you kill him?!' },
    { at: 31, until: 34.6, who: 'odessa', text: TONE_LINES.odessaHangUp },
    { at: 35.6, until: 37.6, who: 'you', text: 'It was you, Samuel.' },
    { at: 37.8, until: 42, who: 'samuel', text: SHOWDOWN.prove, phone: false },
    { at: 42.4, until: 43.8, who: 'you', text: 'Your knife.' },
  ],
  cards: [],
  callouts: [],
  calls: [],
  panels: [{ from: 44, to: 47, panel: 'black' }, { from: 47, to: 55, panel: 'end' }],
  cues: [
    { at: .3, sfx: 'sting' }, { at: 20.1, sfx: 'pickup' }, { at: 24.2, sfx: 'ring' }, { at: 34.8, sfx: 'hangup' },
    { at: 44, sfx: 'sting' }, { at: 47.2, sfx: 'whoosh' },
  ],
  phone: { on: 20.2, off: 34.9 },
  camera: makeCamera([
    { start: 0, end: 6.2, from: [-2.45, 1.6, -2.15], to: [-1.9, 1.6, -2.5], lookFrom: [0, 1.45, -3.05], lookTo: [0, 1.45, -3.05] },
    { start: 6.2, end: 12.2, from: [-4.1, 1.66, 2.55], to: [-4.55, 1.62, 3.05], lookFrom: [-4.95, 1.25, 4.4], lookTo: [-4.95, 1.15, 4.4] },
    { start: 12.2, end: 20.2, from: [-2.6, 1.65, 6], to: [-2.55, 1.6, 6.5], lookFrom: [-2.3, .3, 7.45], lookTo: [-2.3, .15, 7.45] },
    { start: 20.2, end: 35.2, from: [-2.1, 1.64, -2.1], to: [-2.35, 1.6, -2.55], lookFrom: [-2.85, 1.15, -3.8], lookTo: [-2.85, 1.15, -3.8] },
    { start: 35.2, end: 47, from: [-1.25, 1.62, -.55], to: [-1.5, 1.6, -1.1], lookFrom: [-2, 1.8, -4.83], lookTo: [-2.1, 1.75, -4.83] },
    { start: 47, end: 55, from: [-2.6, 1.68, 5.9], to: [-2.6, 1.74, 7.1], lookFrom: [-2.3, 1.45, 1], lookTo: [-2.3, 1.45, 1] },
  ]),
  /** What the world shows while it plays: a few objects already looked at (evidence diamonds, check marks), the icebox open. */
  world: (g: GameState, _phase: number): GameState => ({ ...freshState(), position: g.position, yaw: g.yaw, inspected: ['portrait', 'letters', 'icebox', 'bourbon', 'wardrobe'], clues: ['photo', 'card'], opened: ['icebox'] }),
};
