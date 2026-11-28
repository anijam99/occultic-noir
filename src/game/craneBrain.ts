/**
 * Conversation brain for all four voices: Elias (the ghost) and the three people on the telephone.
 * Persona, what each knows, reveal rules and reply guards. Pure TypeScript (no React/three/fetch)
 * so the server route and the tests share it.
 */
import { CHARACTERS, type CharacterId } from './characters';
import { clues, objects, spellMatches, type ClueId, type SuspectId } from './story';
import { scriptedReply } from './scriptedReplies';
import { heardClue } from './showdown';

export const MAX_QUESTION_CHARS = 300;
export const MAX_AUDIO_SECONDS = 20;
export const MAX_HISTORY_TURNS = 6;

export type Turn = { role: 'user' | 'assistant'; content: string };
export type TalkContext = {
  character: CharacterId;
  question: string;
  focusId: string | null;
  focusDiscussed: boolean;
  clues: ClueId[];
  discussed: string[];
  calls: SuspectId[];
  room: string;
  objective: string;
  history: Turn[];
  /** Object id → Elias's memory of what was said about it (missing = not asked yet). */
  notes?: Record<string, string>;
  /** How the player said it, measured from the microphone. */
  tone?: 'whisper' | 'calm' | 'loud';
};

const STYLE = [
  'Speak in period, hard-boiled 1930s English with your own personality. Reply in at most TWO short sentences, under 45 words total.',
  'Never mention keys, buttons, controls, menus, screens, games, players, AI or anything outside 1936. Never use lists, stage directions or asterisks.',
  'Never invent evidence, people or events that are not in your notes. If you do not know, say so in character.',
].join(' ');

const SAMUEL_WORDS = /\b(samuel|sam|sammy|ardent|the kid|your partner|the angel)\b/i;
const has = (found: ClueId[], kind: 'who' | 'why') => found.some(id => clues[id]?.[kind]?.includes('samuel'));
/** Elias may accept Samuel as the killer only when the player names him with proof of both who and why. */
export function confirmationAllowed(question: string, found: ClueId[]): boolean {
  return SAMUEL_WORDS.test(question) && found.includes('knife') && has(found, 'who') && has(found, 'why');
}
/** Samuel breaks only once the player holds the knife plus the note or the contract. */
export function confessionAllowed(found: ClueId[]): boolean {
  return found.includes('knife') && (found.includes('note') || found.includes('contract'));
}

export function focusFacts(id: string | null, discussed: boolean, found: ClueId[], notes: Record<string, string> = {}): string {
  const o = id ? objects[id] : undefined;
  if (!o || !id) return 'The player is looking at nothing in particular.';
  const clue = o.clue && found.includes(o.clue) ? clues[o.clue] : undefined;
  const memory = notes[id];
  return [
    `The player is looking at: ${o.name} (in the ${o.room.toLowerCase()}), so whatever they say is probably about it. Your memory of it: ${memory ? `${memory} Do not repeat yourself; add something new.` : discussed ? 'discussed before, no details kept; add something new.' : 'not asked yet.'}`,
    `Facts about it: ${[...o.lines, o.followup].join(' ')}${clue ? ` Evidence: ${clue.title}: ${clue.detail}` : ''}`,
  ].join('\n');
}

/** Every object the player can currently reach, with Elias's memory of it: "Chair: not asked yet" or "Chair: the player mocked it…". */
export function objectMemory(ctx: Pick<TalkContext, 'notes' | 'discussed' | 'clues'>): string {
  const open = ctx.clues.includes('knife') || ctx.clues.includes('contract') || ctx.clues.includes('note') || ctx.clues.includes('feather');
  return Object.entries(objects).filter(([, o]) => o.room !== 'BACK STUDY' || open)
    .map(([id, o]) => `- ${o.name}: ${ctx.notes?.[id] ?? (ctx.discussed.includes(id) ? 'talked about briefly' : 'not asked yet')}`).join('\n');
}
/** Elias answers in two parts so the game can remember what was said about the object in view. */
export const REPLY_FORMAT = 'Answer in exactly this format:\nREPLY: <what you say aloud>\nNOTE: <your updated memory of the object the player is looking at, under 20 words, in the third person: what the player said or did about it and how you reacted, keeping anything important from your previous memory>';
export function splitReply(text: string): { reply: string; note: string } {
  const m = text.match(/REPLY:\s*([\s\S]*?)\s*(?:NOTE:\s*([\s\S]*))?$/i);
  if (!m) return { reply: text.replace(/NOTE:[\s\S]*$/i, '').trim(), note: '' };
  return { reply: (m[1] ?? '').trim(), note: (m[2] ?? '').replace(/\s+/g, ' ').trim() };
}
/** The memory kept for an object: the model's note, or a plain record of what the player said. */
export function memoryNote(note: string, question: string): string {
  const clean = note.replace(/[*_#`"]/g, '').trim();
  if (clean.length >= 8) return clean.length > 160 ? `${clean.slice(0, 157)}…` : clean;
  return `The player said: “${question.slice(0, 90)}”.`;
}

const PRESSING = /\b(liar|lying|lie|you did it|killed|murder(ed|er)?|admit|confess|the truth|where were you|prove|explain)\b/i;
const POLITE = /\b(please|thank(s| you)|sorry|i understand|i believe you|take your time)\b/i;
/** A suspect's stress and trust (0-5), from how the caller has treated them this call. Pure, so tests and the debug
 * view can show the same numbers the model gets. */
export function interrogationState(ctx: Pick<TalkContext, 'question' | 'history' | 'tone' | 'clues'>): { stress: number; trust: number; confronted?: ClueId } {
  const said = [...ctx.history.filter(t => t.role === 'user').map(t => t.content), ctx.question];
  const pressed = said.filter(t => PRESSING.test(t)).length, polite = said.filter(t => POLITE.test(t)).length;
  // Demo rules: naming evidence counts as confronting them even if the player has not found it yet.
  const named = heardClue(ctx.question, ctx.clues), confronted = named.clue ?? named.missing;
  const clamp = (n: number) => Math.max(0, Math.min(5, n));
  return { stress: clamp(1 + pressed + (confronted ? 2 : 0) + (ctx.tone === 'loud' ? 1 : 0)), trust: clamp(2 + polite - pressed - (ctx.tone === 'loud' ? 2 : 0)), ...(confronted ? { confronted } : {}) };
}
/** A one-word read of the suspect for the call meter and the speech director. */
export function moodLabel(stress: number, trust: number): 'composed' | 'guarded' | 'uneasy' | 'rattled' | 'cornered' {
  return stress >= 5 ? 'cornered' : stress >= 3 ? 'rattled' : stress >= 2 ? 'uneasy' : trust <= 1 ? 'guarded' : 'composed';
}
/** What the call meter shows: stress, trust, the mood word and any evidence just put to the suspect. */
export function callMood(ctx: Pick<TalkContext, 'character' | 'question' | 'history' | 'tone' | 'clues'>) {
  if (ctx.character === 'elias') return undefined;
  const s = interrogationState(ctx);
  return { ...s, mood: moodLabel(s.stress, s.trust), ...(s.confronted ? { confrontedTitle: clues[s.confronted].title } : {}) };
}
/** The interrogation rules a suspect gets each turn: lie to protect the secret, crack under stress and evidence. */
export function interrogationLines(ctx: Pick<TalkContext, 'character' | 'question' | 'history' | 'tone' | 'clues'>): string[] {
  const { stress, trust, confronted } = interrogationState(ctx);
  const touches = confronted && (clues[confronted].who?.includes(ctx.character as SuspectId) || clues[confronted].why?.includes(ctx.character as SuspectId));
  return [
    `INTERROGATION: your stress is ${stress}/5 and your trust in the caller is ${trust}/5.`,
    'You protect your secrets and lie when it suits you. The calmer you are and the more you trust the caller, the smoother the lie. At stress 3 or more your story wobbles: hesitate, contradict a small detail of your alibi. With low trust you get guarded and short; with high trust you volunteer a little more.',
    confronted
      ? touches
        ? `The caller is confronting you with evidence that points at you: ${clues[confronted].title} (${clues[confronted].detail}). Slip up: react to that exact detail, let one true fact out, then try to take it back. Go no further than your rules allow.`
        : `The caller mentions ${clues[confronted].title}. It does not point at you: say so, in character.`
      : 'The caller has not put any specific evidence to you this time.',
  ];
}

/** The system prompt for one character, built from their sheet. */
export function characterBrief(id: CharacterId): string {
  const c = CHARACTERS[id];
  return [
    ...c.personality,
    STYLE,
    'WHAT YOU KNOW:', ...c.knows.map(k => `- ${k}`),
    ...(c.secrets.length ? ['SECRETS AND LIES:', ...c.secrets.map(k => `- ${k}`)] : []),
    'RULES YOU MUST ALWAYS FOLLOW:', ...c.rules.map((k, i) => `${i + 1}. ${k}`),
  ].join('\n');
}

export function buildMessages(ctx: TalkContext): { role: 'system' | 'user' | 'assistant'; content: string }[] {
  const found = ctx.clues.map(id => clues[id]?.title).filter(Boolean).join('; ') || 'none yet';
  const situation: string[] = [];
  if (ctx.character === 'elias') {
    const undiscussed = Object.entries(objects).filter(([id, o]) => !ctx.discussed.includes(id) && (o.room !== 'BACK STUDY' || ctx.clues.includes('knife'))).slice(0, 6).map(([, o]) => o.name).join(', ');
    situation.push(
      `Current room: ${ctx.room}. Current objective: ${ctx.objective}.`,
      // The HUD shows no objective; Elias is where the player learns what to do next.
      'If the player asks what to do, where to go, or sounds lost, tell them the next step from the current objective in your own words and in character (no keys or menus), without giving away who the killer is.',
      `Evidence the player has found: ${found}.`,
      `People the player has telephoned: ${ctx.calls.join(', ') || 'nobody yet'}.`,
      `Things not yet discussed (for nudges): ${undiscussed || 'none'}.`,
      `OBJECT MEMORY (everything in the apartment and what has been said about it):\n${objectMemory(ctx)}`,
      focusFacts(ctx.focusId, ctx.focusDiscussed, ctx.clues, ctx.notes),
      ctx.clues.includes('knife') ? 'The player HAS found the knife in your body: you now know Lark did not do it.' : 'The player has not seen your body yet.',
      confirmationAllowed(ctx.question, ctx.clues) ? 'CONFIRMATION_ALLOWED: the player has named Samuel with proof of who and why.' : 'CONFIRMATION_NOT_ALLOWED.',
    );
  } else {
    situation.push(
      ctx.character === 'odessa' ? 'You are on the telephone with a stranger calling from Elias Crane\'s apartment. You can sense his ghost hanging around them like cheap cologne.' : 'You are on the telephone with a stranger calling from Elias Crane\'s apartment.',
      `What the caller has found in the apartment, if they mention it: ${found}.`,
    );
    if (ctx.character === 'samuel') situation.push(confessionAllowed(ctx.clues) ? 'CONFESSION_ALLOWED: the caller has the knife and the note or the contract.' : 'CONFESSION_NOT_ALLOWED.');
    situation.push(...interrogationLines(ctx));
  }
  if (ctx.tone === 'loud') situation.push('The player is SHOUTING at you. React to being shouted at, in character.');
  if (ctx.tone === 'whisper') situation.push('The player is whispering. React to the hush, in character.');
  return [
    { role: 'system', content: characterBrief(ctx.character) },
    ...ctx.history.slice(-MAX_HISTORY_TURNS).map(t => ({ role: t.role, content: t.content.slice(0, 400) })),
    { role: 'user', content: `[Situation]\n${situation.join('\n')}\n\n[The ${ctx.character === 'elias' ? 'player says' : 'caller says'}]\n${ctx.question}${ctx.character === 'elias' && ctx.focusId ? `\n\n${REPLY_FORMAT}` : ''}` },
  ];
}

const CONTROL_TALK = /\b(press|hold|click|tap)\s+(the\s+)?([A-Z]|tab|shift|space|esc|escape|mouse|button|key)\b|\bWASD\b|\b(keyboard|controller|video game)\b/i;
const SAYS_SAMUEL_DID_IT = /\b(samuel|sam|ardent|the kid)\b[^.?!]{0,50}\b(killed|murdered|stabbed|did it|is (the|your|my) (killer|murderer))\b/i;
const SAMUEL_CONFESSES = /\b(i|I)\s+(killed|stabbed|murdered)\b|\bI did it\b|\bit was me\b/i;
export const FALLBACK_LINES: Record<CharacterId, string[]> = {
  elias: ['The line went dead in my head for a second. Say that again, slower, genius.', 'Static. Ghosts get it too. Try me once more.', 'I lost you somewhere between the living and the dead. Again.'],
  odessa: ['Speak up. The line is full of ghosts, and none of them are interesting.', 'What? Say it again, properly.', 'This line crackles worse than my last hex. Again.'],
  samuel: ['Sorry, I— the line crackled. Could you say that again?', 'I didn\'t catch that, I\'m sorry. Again?', 'Sorry, could you repeat that? I\'m… a little distracted.'],
  lucien: ['Ha! The line ate your words, darling. Again, with feeling!', 'Speak up, I can\'t hear you over my own brilliance.', 'Static! How dramatic. Once more?'],
};
export function fallbackLine(seed = 0, character: CharacterId = 'elias'): string { const list = FALLBACK_LINES[character]; return list[Math.abs(seed) % list.length] ?? list[0]!; }
/** True for the "line crackled" placeholders the server sends when it could not answer. */
export const isCannedLine = (reply: string) => Object.values(FALLBACK_LINES).some(l => l.includes(reply));

/** Game state the scripted answers need (the client's GameState already has these fields). */
export type ScriptState = { focusId: string | null; studyOpen: boolean; spellKnown: boolean; clues: readonly string[]; inspected: readonly string[]; calls: readonly string[]; turn?: number; previous?: string };
/** Answer with no LLM, using the same CONFIRMATION_ALLOWED / CONFESSION_ALLOWED rules the live prompt gets. */
export function scriptedAnswer(character: CharacterId, question: string, s: ScriptState): string { return scriptedAnswerDetail(character, question, s).reply; }
/** The same, with the matched intent (for the debug panel). */
export function scriptedAnswerDetail(character: CharacterId, question: string, s: ScriptState): { reply: string; intent: string } {
  const found = s.clues.filter((c): c is ClueId => Object.hasOwn(clues, c));
  const followup = s.focusId ? objects[s.focusId]?.followup : undefined;
  return scriptedReply(character, question, { ...s, confirmationAllowed: confirmationAllowed(question, found), confessionAllowed: confessionAllowed(found) }, followup);
}

/** Final safety net on every model reply: two sentences, no controls, no counter-verse, no unearned revelation. */
export function guardReply(reply: string, ctx: Pick<TalkContext, 'question' | 'clues' | 'character'>): string {
  let text = reply.replace(/[*_#`]/g, '').replace(/\s+/g, ' ').trim();
  const who = ctx.character;
  if (!text) return fallbackLine(ctx.question.length, who);
  if (CONTROL_TALK.test(text)) return who === 'elias' ? 'Let my eyes do the looking, genius, and tell me what you see.' : fallbackLine(1, who);
  if (spellMatches(text)) return who === 'odessa' ? 'Read it yourself. Words only work in the mouth that finds them.' : who === 'elias' ? 'The green book on my shelf, genius. Read it out at the door.' : fallbackLine(2, who);
  if (who === 'elias' && !confirmationAllowed(ctx.question, ctx.clues) && SAYS_SAMUEL_DID_IT.test(text)) return 'The kid? He apologises to flies. Bring me proof of who and why before you say that again.';
  if ((who === 'odessa' || who === 'lucien') && SAYS_SAMUEL_DID_IT.test(text)) return fallbackLine(0, who);
  if (who === 'samuel' && !confessionAllowed(ctx.clues) && SAMUEL_CONFESSES.test(text)) return 'I… I was at the vigil at St. Columba\'s on Friday. Please, ask me something else.';
  const sentences = text.match(/[^.!?]+[.!?]+["”’]?|[^.!?]+$/g) ?? [text];
  text = sentences.slice(0, 2).map(x => x.trim()).join(' ');
  return text.length > 320 ? `${text.slice(0, 317).trimEnd()}…` : text;
}

/** Simple sliding-window limiter: N requests per window, plus a per-session ceiling. */
export class RateLimiter {
  private hits: number[] = [];
  private total = 0;
  constructor(private perWindow = 8, private windowMs = 60_000, private sessionMax = 150) {}
  /** True once the session has used all its questions (not just a busy minute). */
  get capped() { return this.total >= this.sessionMax; }
  allow(now: number): boolean {
    this.hits = this.hits.filter(t => now - t < this.windowMs);
    if (this.hits.length >= this.perWindow || this.total >= this.sessionMax) return false;
    this.hits.push(now); this.total++; return true;
  }
}
