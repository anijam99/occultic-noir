/**
 * The finale as a two-beat voice showdown: name the killer out loud; the accused says "Prove it"; name one piece of
 * evidence. Decisive proof breaks the killer; a weak one gets scoffed at and one more try; a second miss, or the wrong
 * name, ends in Limbo. Pure rules here; Game.tsx plays the voices.
 */
import { canAccuse, puzzles, type ClueId, type GameState, type SuspectId } from './story';

/** Evidence that breaks Samuel when it is named to his face (each one ties him to the knife, the seal or the reason). */
export const DECISIVE: ClueId[] = ['knife', 'feather', 'seal', 'photo', 'contract', 'note'];

/** What each piece of evidence is called out loud. */
const CLUE_WORDS: Record<ClueId, RegExp> = {
  card: /\b(joker|card)\b/, casefile: /\b(lark('?s)? file|case ?file|file)\b/, diary: /\b(diary|pocket ?book|notebook)\b/,
  cups: /\b(tea ?cups?|cups?|tea)\b/, photo: /\b(photo(graph)?s?|picture|portrait)\b/, seal: /\b(seal|warden)\b/,
  knife: /\b(knife|blade|dagger)\b/, bite: /\b(bite|teeth|fangs?)\b/, feather: /\b(feathers?|wing)\b/,
  contract: /\b(contract|broker)\b/, note: /\b(note|letter|rip it up)\b/,
};
/** The piece of evidence named in a transcript: one you hold, or one you named but never found. */
export function heardClue(transcript: string, held: ClueId[]): { clue?: ClueId; missing?: ClueId } {
  const t = transcript.toLowerCase();
  const named = (Object.keys(CLUE_WORDS) as ClueId[]).filter(id => CLUE_WORDS[id].test(t));
  const mine = named.find(id => held.includes(id));
  return mine ? { clue: mine } : named[0] ? { missing: named[0] } : {};
}

/** Step 1: naming the killer. The right name gets "Prove it"; a wrong one is the verdict, and it is wrong. */
export function nameKiller(state: GameState, suspect: SuspectId): { state: GameState; outcome: 'prove' | 'deny' | 'locked' } {
  if (!canAccuse(state)) return { state, outcome: 'locked' };
  if (suspect === puzzles.killer) return { state, outcome: 'prove' };
  return { state: { ...state, wrongAnswers: state.wrongAnswers + 1, ending: 'bound' }, outcome: 'deny' };
}
/** Step 2: the proof. Demo rules: naming decisive evidence cracks him whether or not it was found; anything weaker
 * (or no clue at all) is scoffed at once, and a second push breaks him under pressure. Only a wrong name loses. */
export function presentProof(state: GameState, clue: ClueId | null, misses: number): { state: GameState; outcome: 'crack' | 'scoff' | 'pressure' } {
  if (clue && DECISIVE.includes(clue)) return { state: { ...state, ending: 'released' }, outcome: 'crack' };
  if (misses >= 1) return { state: { ...state, ending: 'released' }, outcome: 'pressure' };
  return { state, outcome: 'scoff' };
}

/** The accused's voiced lines (recorded by `npm run voices`). */
export const SHOWDOWN = {
  prove: 'Me? Eli was my partner. I loved that man. Prove it.',
  deny: {
    odessa: 'Me? I’d have cursed him, sugar, not stabbed him. You’ve got the wrong witch.',
    lucien: 'Me? Darling, if I had killed Crane, I would have signed it. Look elsewhere.',
  } satisfies Partial<Record<SuspectId, string>>,
  scoff: 'That? That proves nothing. You’re guessing, and you know it.',
  last: 'You’ve got nothing. Goodnight, neighbour.',
  /** Samuel breaking under pressure when the player keeps pushing without decisive proof. */
  pressure: 'Stop. Please, stop… All right. It was me. I did it so the Broker could never have him.',
  crack: {
    knife: 'My knife. I blessed it myself… All right. It was me.',
    feather: 'That’s mine. I never shed where he could see… Yes. It was me.',
    seal: 'Only an angel can raise a Warden’s Seal. You know that… It was me.',
    photo: 'Partners, always. I meant every word. That’s why I did it.',
    contract: 'You found the contract. Then you know why. I couldn’t let the Broker collect.',
    note: 'I begged him to tear that up. He wouldn’t. So I did what I had to.',
  } as Partial<Record<ClueId, string>>,
  /** Elias, after a second miss. */
  eliasFail: 'Sam walks. That wasn’t proof. That was a hunch wearing a hat.',
};
