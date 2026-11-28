/**
 * Every scripted (non-AI) line the game can speak, with its voice. `npm run voices` turns this list into
 * MP3s under public/voice/, so those lines are served from the repository instead of spending Inworld credits.
 * Live AI replies can't be pre-generated; they go to Inworld (and the server's shared cache).
 */
import { CHARACTERS, CALLERS } from './characters';
import { NARRATOR_VOICE, PITCH_LINES, reelVoice } from './pitch';
import { TRAILER_REEL } from './trailerReel';
import { BITE_LINES, INTRO, freshState, hint, objects, puzzles, rejection, suspects, type GameState, type MotiveId } from './story';
import { PLAYER_VOICE, TRAILER_SPOKEN } from './trailer';
import { allScriptedLines } from './scriptedReplies';
import { SHOWDOWN } from './showdown';
import { TONE_LINES } from './toneLines';
import { OPERATOR, OPERATOR_VOICE } from './operator';

/** Elias's voice; lines spoken without an explicit voice use it. Must match the server default. */
export const DEFAULT_VOICE = 'Conrad';
export type VoiceLine = { text: string; voiceId: string };

export function scriptedVoiceLines(): VoiceLine[] {
  const elias: string[] = [...INTRO, ...TRAILER_SPOKEN.filter(l => l.who === 'elias').map(l => l.line), ...BITE_LINES];
  for (const o of Object.values(objects)) elias.push(...o.lines, o.followup);
  const { maximumWrong: _m, killer: _k, ...lists } = puzzles; void _m; void _k;
  for (const list of Object.values(lists)) elias.push(...list);
  const s = freshState();
  const states: Partial<GameState>[] = [{}, { spellKnown: true }, { studyOpen: true }, { studyOpen: true, clues: ['knife'] }, { studyOpen: true, clues: ['knife', 'note'] }, { studyOpen: true, clues: ['knife', 'note', 'photo'] }];
  for (const extra of states) elias.push(hint({ ...s, ...extra }));
  for (const sus of suspects) for (const m of ['', 'trial', 'soul', 'jealousy', 'revenge'] as (MotiveId | '')[]) for (const ev of [['bite', 'seal'], ['knife', 'photo'], ['note', 'contract'], ['knife', 'note']] as const) elias.push(rejection(sus.id, [...ev], m));
  for (const id of CALLERS) { const a = CHARACTERS[id].afterCall; if (a) elias.push(a); }
  const lines: VoiceLine[] = elias.map(text => ({ text, voiceId: DEFAULT_VOICE }));
  for (const l of TRAILER_SPOKEN) if (l.who === 'you') lines.push({ text: l.line, voiceId: PLAYER_VOICE });
  for (const id of CALLERS) { const g = CHARACTERS[id].greeting; if (g) lines.push({ text: g, voiceId: CHARACTERS[id].voiceId }); }
  // Scripted replies (used when the LLM is unavailable), each in its speaker's voice. Samuel's confession is spoken line by line.
  for (const [who, list] of Object.entries(allScriptedLines()) as [keyof typeof CHARACTERS, string[]][]) for (const t of list) lines.push({ text: t, voiceId: CHARACTERS[who].voiceId });
  lines.push({ text: 'Right words, wrong spot. Say them at the study door, genius.', voiceId: DEFAULT_VOICE });
  // Finale showdown: the accused answer in their own voices; Elias's line after a second miss.
  const sam = CHARACTERS.samuel.voiceId;
  for (const t of [SHOWDOWN.prove, SHOWDOWN.scoff, SHOWDOWN.last, ...Object.values(SHOWDOWN.crack)]) if (t) lines.push({ text: t, voiceId: sam });
  for (const [who, t] of Object.entries(SHOWDOWN.deny) as [keyof typeof CHARACTERS, string][]) lines.push({ text: t, voiceId: CHARACTERS[who].voiceId });
  lines.push({ text: SHOWDOWN.eliasFail, voiceId: DEFAULT_VOICE });
  lines.push({ text: TONE_LINES.spellLoud, voiceId: DEFAULT_VOICE }, { text: TONE_LINES.odessaHangUp, voiceId: CHARACTERS.odessa.voiceId });
  // The switchboard operator (call by voice).
  for (const t of [OPERATOR.greet, OPERATOR.unclear, ...CALLERS.map(OPERATOR.connecting)]) lines.push({ text: t, voiceId: OPERATOR_VOICE });
  for (const l of [...PITCH_LINES, ...TRAILER_REEL.lines]) lines.push({ text: l.text, voiceId: reelVoice(l.who) });
  const seen = new Set<string>();
  return lines.filter(l => l.text.trim() && !seen.has(`${l.voiceId}|${l.text}`) && (seen.add(`${l.voiceId}|${l.text}`), true));
}
