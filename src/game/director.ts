/**
 * The speech director: rewrites a live reply for Inworld TTS-2 before it is spoken, without changing the words.
 * It opens with a steering tag for the character's delivery (stronger as their stress rises), turns ellipses and
 * dashes into short SSML pauses, and adds a non-verbal ([sigh], [laugh], [breathe]) where the mood calls for one.
 * Rule-based on purpose: no extra LLM call, so it is free, instant and never counts against the call cap.
 * Subtitles show the plain reply; only the audio gets the tags.
 */
import type { CharacterId } from './characters';

export type DirectorMood = { stress: number; trust: number };

/** Steering tags per character, calm → cracking. Natural-language instructions, as the TTS-2 docs recommend. */
const DELIVERY: Record<CharacterId, [calm: string, uneasy: string, cracking: string]> = {
  elias: ['[say in a low gravelly tone with dry sarcasm]', '[say in a low gravelly tone with dry sarcasm]', '[say in a low gravelly tone with dry sarcasm]'],
  odessa: ['[say dryly with a sharp, impatient edge]', '[say coldly with clipped words]', '[say angrily through gritted teeth with force]'],
  samuel: ['[say gently and earnestly in a soft voice]', '[say nervously with hesitant pauses]', '[say with a trembling voice, close to tears, with deliberate pauses]'],
  lucien: ['[say theatrically with playful menace]', '[say theatrically with a mocking, sing-song lilt]', '[say manically with a fast pace and a sharp edge]'],
};

export function directSpeech(text: string, who: CharacterId, mood?: DirectorMood): string {
  const stress = mood?.stress ?? 1;
  const level = stress >= 4 ? 2 : stress >= 2 ? 1 : 0;
  let body = text.trim()
    .replace(/\s*(?:…|\.\.\.)\s*/g, '… <break time="500ms" /> ')
    .replace(/\s+[—–]\s+/g, ' <break time="300ms" /> ')
    .replace(/\s+/g, ' ').trim();
  // Non-verbals: Lark laughs at his own jokes; a cornered Samuel sighs before he speaks, a rattled one takes a breath.
  if (who === 'lucien' && /\b(ha|haha|darling)\b/i.test(text)) body = body.replace(/([.!?])\s/, '$1 [laugh] ');
  const lead = who === 'samuel' && level === 2 ? '[sigh] ' : who === 'samuel' && level === 1 ? '[breathe] ' : '';
  return `${DELIVERY[who][level]} ${lead}${body}`;
}

/** The plain text inside directed speech (what subtitles would show): tags and breaks removed. */
export const plainSpeech = (s: string) => s.replace(/\[[^\]]*\]\s*/g, '').replace(/<break[^>]*\/>\s*/g, '').replace(/\s+/g, ' ').trim();
