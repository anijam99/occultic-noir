/** Call by voice: at Elias's telephone, hold V and ask the operator for someone ("Operator, get me Odessa"). */
import { CHARACTERS } from './characters';
import { heardSuspect, type SuspectId } from './story';

/** The switchboard operator's Inworld voice (the server swaps in another female voice if this one is missing). */
export const OPERATOR_VOICE = 'Olivia';
export const OPERATOR = {
  greet: 'Number, please?',
  unclear: 'I didn’t catch that, caller. Who shall I ring?',
  connecting: (id: SuspectId) => `Connecting you to ${CHARACTERS[id].name}. Hold the line.`,
};
/** Besides names: the roles, places and numbers on Elias's card. */
const ALIASES: Record<SuspectId, RegExp> = {
  odessa: /\b(witch|bleecker|hex)\b/, samuel: /\b(angel|partner|the kid|precinct)\b/, lucien: /\b(vampire|velvet coffin|count|club)\b/,
};
/** Who the player asked for, or null when it is unclear (none, or more than one). */
export function heardCallee(transcript: string): SuspectId | null {
  const byName = heardSuspect(transcript); if (byName) return byName;
  const t = transcript.toLowerCase(), digits = t.replace(/\D/g, '');
  const hits = (Object.keys(ALIASES) as SuspectId[]).filter(id => ALIASES[id].test(t) || (digits.length >= 4 && CHARACTERS[id].phone?.replace(/\D/g, '').endsWith(digits.slice(-4))));
  return hits.length === 1 ? hits[0]! : null;
}
