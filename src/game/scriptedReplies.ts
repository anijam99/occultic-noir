/**
 * Scripted replies: Occultic Noir works with no LLM.
 *
 * Used when /api/public/crane-talk cannot reach the LLM (no Inworld credits, offline,
 * rate-limited) and as an instant first answer for the questions new players actually ask.
 * Every line is fixed text, so `allScriptedLines()` can be fed to `npm run voices`
 * to pre-generate Conrad / Morgana / Dennis / Alex audio once Inworld credits are back.
 *
 * Rules kept from the live prompts: in period (1936), at most two short sentences,
 * never recite the counter-verse, never name Samuel before the player has the proof,
 * Samuel only confesses when CONFESSION_ALLOWED, Elias only accepts Samuel when
 * CONFIRMATION_ALLOWED.
 */

export type Character = 'elias' | 'odessa' | 'samuel' | 'lucien';

/** Clue ids as used by the game's object catalogue. */
export type Clue =
  | 'card' | 'diary' | 'casefile' | 'seal' | 'cups' | 'photo'
  | 'contract' | 'note' | 'feather' | 'knife' | 'bite';

export interface ScriptContext {
  /** Object under the crosshair when the player spoke, e.g. 'telephone', 'study', 'body'. */
  focusId: string | null;
  studyOpen: boolean;
  /** The player has read the grimoire (game state spellKnown). */
  spellKnown: boolean;
  clues: readonly string[];
  inspected: readonly string[];
  /** Characters already phoned. */
  calls?: readonly string[];
  /** Game says the player has enough proof to accuse Samuel (Elias may agree). */
  confirmationAllowed?: boolean;
  /** Game says Samuel may confess on the phone. */
  confessionAllowed?: boolean;
  /** How many replies this character has given already (rotates variants). */
  turn?: number;
  /** The player's previous question to this character, so short follow-ups ("why him?") keep their thread. */
  previous?: string;
}

export interface ScriptedReply {
  reply: string;
  /** Which intent matched, for the debug readout and analytics. */
  intent: string;
}

type Stage = 'sealed' | 'open' | 'body' | 'proof';
type Lines = string | readonly string[];
type Rule = {
  intent: string;
  match: RegExp;
  /** Return null to fall through to the next rule. */
  reply: (c: ScriptContext, stage: Stage) => Lines | null;
};

const has = (c: ScriptContext, ...ids: string[]) => ids.every(id => c.clues.includes(id));
const any = (c: ScriptContext, ...ids: string[]) => ids.some(id => c.clues.includes(id));

/** Story stage, also shown in the debug panel. */
export function stageOf(c: ScriptContext): Stage {
  if (!c.studyOpen) return 'sealed';
  if (!has(c, 'knife')) return 'open';
  if (!(has(c, 'contract') && any(c, 'note', 'feather', 'photo'))) return 'body';
  return 'proof';
}

function pick(lines: Lines, turn = 0): string {
  return typeof lines === 'string' ? lines : lines[Math.abs(turn) % lines.length]!;
}

/* ------------------------------------------------------------------ */
/* Shared patterns                                                      */
/* ------------------------------------------------------------------ */

const P = {
  hello: /^(hi|hello|hey|yo|good (morning|evening|night)|crane|elias|testing|test|can you hear)\b|hello,? (crane|elias)/i,
  whoAreYou: /who (are|r) (you|u)|what are you|your name|are you (a )?ghost|are you real|who('s| is) (talking|this|in my head)/i,
  whoAmI: /who am i|what am i|why am i here|where am i|what happened to me|my head|why (can'?t i|don'?t i) remember/i,
  whatNow: /what (do|should|can) i do|what now|where (do i|should i) (go|start|look)|help|hint|stuck|lost|clue|next|objective|what('s| is) (my|the) (goal|task|job)|how do i (win|play|finish)/i,
  howDie: /how (did|do) you die|how were you (killed|murdered)|what happened to you|cause of death|how('d| did) it happen/i,
  whoKilled: /who (killed|murdered|did (it|this))|who\b[^.?!]{0,30}\b(killed|murdered|stabbed|did (it|this) to) (you|him|elias)|who('s| is) the (killer|murderer)|whodunn?it|who (do|should) (i|we|you) suspect|(any|your) suspects?\b/i,
  door: /(open|unlock|get (in|into|past)|break|enter).*(door|study|seal)|(door|study|seal).*(open|locked|unlock|get in)|how do i get in/i,
  verse: /\b(verse|spell|incantation|chant|words|magic words|counter)\b/i,
  seal: /\b(seal|gold(en)? (light|ring)|ring of light|warden)\b/i,
  grimoire: /\b(grimoire|green book|spell ?book|lesser key)\b/i,
  phone: /\b(phone|telephone|call|ring|dial|number)\b/i,
  verdict: /\b(accuse|verdict|assize|judge|court|dawn|name the killer|solve|how do i (win|end))\b/i,
  lark: /\b(lark|lucien|vampire|count|velvet coffin|joker)\b/i,
  odessa: /\b(odessa|vane|witch|your ex|ex-?girlfriend)\b/i,
  sam: /\b(sam|samuel|ardent|partner|the kid|angel|halo)\b/i,
  broker: /\b(broker|sloane|abernathy|demon|hell'?s kitchen|devil)\b/i,
  knife: /\b(knife|blade|dagger|silver|stab)/i,
  bite: /\b(bite|neck|puncture|fang|teeth marks?)\b/i,
  feather: /\b(feather|window|fire ?escape|sill)\b/i,
  contract: /\b(contract|parchment|soul|deal|bargain|signed)\b/i,
  note: /\b(note|letter|tear it up|rip it up|handwriting|crumpled)\b/i,
  tea: /\b(tea|cups?|honey|kettle)\b/i,
  photo: /\b(photo|photograph|picture|portrait|mirror)\b/i,
  diary: /\b(diary|desk|drawer|wednesday|friday)\b/i,
  card: /\b(card|playing card|joker|sunshine|midnight)\b/i,
  why: /\bwhy\b|motive|reason/i,
  where: /where were you|alibi|friday night|what were you doing/i,
  thanks: /\b(thanks|thank you|cheers)\b/i,
  insult: /\b(shut up|stupid|idiot|dumb|annoying|hate you)\b/i,
  thisThing: /\b(this|that|it|what('s| is) (this|that|here))\b/i,
};

const ACCUSE = /\b(did it|killed (you|him|elias)|the killer|murder(er|ed)|is guilty|i (think|bet|know|accuse)|it was|it'?s)\b/i;

/* ------------------------------------------------------------------ */
/* Elias                                                                */
/* ------------------------------------------------------------------ */

/** Next step for a stuck player, by stage and what they have touched. */
function eliasHint(c: ScriptContext, s: Stage): string {
  if (s === 'sealed') {
    if (c.spellKnown) return 'You have the words. Stand at the study door, look right at the gold seal, and say them like you mean it.';
    if (!c.inspected.includes('letters')) return 'Start at the front door, genius. Somebody slid a card under it, and I want to know who.';
    return 'The study door is sealed with a spell. I kept a green book of spells on the living room shelf. Read it.';
  }
  if (s === 'open') return 'My body’s in the study. Go and look. I’ll close my eyes. Figuratively.';
  if (s === 'body') {
    if (!has(c, 'contract')) return 'The shelf in the study, and the floor. Paper tells you why. Bodies only tell you how.';
    if (!(c.calls?.length)) return 'Ring the people who knew me. Ask them where they were Friday. Somebody’s lying, and they’re bad at it.';
    return 'Whose knife is that? Somebody in this flat has a photograph. And somebody drank tea here Friday.';
  }
  return 'When you’re sure, open the casebook and give the Assize a name, a reason and proof. One chance.';
}

const ELIAS: Rule[] = [
  { intent: 'hello', match: P.hello, reply: () => [
    'Finally, it talks. Yes, I hear you. I’m right here with you, where else would I be?',
    'Loud and clear, 4B. Now ask me something useful.',
  ] },
  { intent: 'who-are-you', match: P.whoAreYou, reply: () =>
    'Elias Crane, private detective, occult cases. Murdered Friday night, haunting your head since Sunday. Pleased to meet you.' },
  { intent: 'who-am-i', match: P.whoAmI, reply: () =>
    'You’re the neighbour from 4B. You knocked about the smell, I needed a body, you hit your head. That’s why nothing makes sense. Mostly.' },
  { intent: 'what-now', match: P.whatNow, reply: (c, s) => eliasHint(c, s) },

  // Accusations first, so "I think Sam did it" never falls into the Sam bio.
  { intent: 'accuse-sam', match: new RegExp(`${P.sam.source}[^.?!]*${ACCUSE.source}|${ACCUSE.source}[^.?!]*${P.sam.source}`, 'i'), reply: c => {
    if (c.confirmationAllowed) return 'The kid. With his own blessed knife. Open the casebook and give the Assize his name, his reason and the proof. They only listen once.';
    if (has(c, 'knife')) return 'Sam? The kid apologises to doors. You’ll need more than a hunch in a hat. Show me why he’d do it.';
    return 'Sam? My partner? He hated Lark more than I did. Wash your mouth out, 4B.';
  } },
  { intent: 'accuse-lark', match: new RegExp(`${P.lark.source}[^.?!]*${ACCUSE.source}|${ACCUSE.source}[^.?!]*${P.lark.source}`, 'i'), reply: c =>
    has(c, 'knife')
      ? 'Lark? I was stabbed with blessed silver, genius. He has teeth, and that knife would’ve burned his hand off.'
      : 'Lark. I’d bet my soul on it, if I still had collateral. Get me into that study and prove it.' },
  { intent: 'accuse-odessa', match: new RegExp(`${P.odessa.source}[^.?!]*${ACCUSE.source}|${ACCUSE.source}[^.?!]*${P.odessa.source}`, 'i'), reply: () =>
    'Odessa would curse me, not stab me. And her magic burns green. That seal was gold.' },

  { intent: 'who-killed', match: P.whoKilled, reply: (c, s) => {
    if (s === 'sealed' || s === 'open') return 'Lark. The vampire. He left his card under my door. Get me into the study and we’ll prove it.';
    if (s === 'body') return 'Not Lark. Not with blessed silver. Then who, genius? Look around. Look closer.';
    return c.confirmationAllowed
      ? 'You already know. Say it to the Assize, in the casebook. I can’t.'
      : 'Somebody I let in. Somebody with grace in their hands. Find me the why.';
  } },
  { intent: 'how-die', match: P.howDie, reply: c =>
    has(c, 'knife')
      ? 'A silver knife in the chest, feather on the hilt. Blessed silver. The killer’s hands weren’t burned by it.'
      : 'I don’t remember. Wednesday to Friday is gone. My body’s in the study, so start there.' },

  { intent: 'door', match: P.door, reply: c => c.studyOpen
    ? 'It’s open, genius. Walk in. Mind the body, it’s me.'
    : c.spellKnown
      ? 'Stand at the study door, look at the gold seal, and say the counter-verse out loud. All of it.'
      : 'Fists won’t open that seal. Words will. There’s a green grimoire on the living room shelf.' },
  { intent: 'verse', match: P.verse, reply: c => c.studyOpen
    ? 'The verse did its job. The study’s open.'
    : c.spellKnown
      ? 'You found the page, I didn’t. Say it at the door, every word, like you mean it.'
      : 'I don’t recite spells, I keep books of them. Green spine, living room shelf.' },
  { intent: 'seal', match: P.seal, reply: c => has(c, 'knife')
    ? 'Gold. Blessed hands only. No witch, no vampire. I don’t like where that goes.'
    : 'A Warden’s Seal. Gold, which bothers me. I’d have bet on green.' },
  { intent: 'grimoire', match: P.grimoire, reply: c => c.spellKnown
    ? 'The Lesser Key of Doors. You found the page. Now go use it.'
    : 'The Lesser Key of Doors. Odessa gave it to me. Living room shelf, green spine.' },
  { intent: 'phone', match: P.phone, reply: () =>
    'Telephone’s in the living room. Three numbers on the card: my ex the witch, my partner the saint, my nemesis the vampire. Pick your poison.' },
  { intent: 'verdict', match: P.verdict, reply: c => c.confirmationAllowed
    ? 'Open the casebook. A name, a reason and the proof. The Assize only listens once.'
    : 'At dawn the Assize weighs me. When you can prove who and why, open the casebook. Not before.' },

  { intent: 'knife', match: P.knife, reply: c => has(c, 'photo')
    ? 'Feather on the hilt. Same knife as the photograph. Same hands, probably. Don’t make me say it.'
    : has(c, 'knife')
      ? 'Silver, feather on the hilt, blessed. Somebody in this flat has a photograph of a knife like that.'
      : 'What knife? You’re ahead of me, 4B. My body’s in the study.' },
  { intent: 'bite', match: P.bite, reply: () =>
    'That’s Odessa. She bites when she’s annoyed. Thursday was a whole thing. We’re not discussing Thursday.' },
  { intent: 'feather', match: P.feather, reply: c => has(c, 'feather')
    ? 'A glowing feather on the sill. Pigeons don’t glow. I know exactly one person who sheds light.'
    : 'The study window opens on the fire escape. Check the sill when you’re in there.' },
  { intent: 'contract', match: P.contract, reply: c => has(c, 'contract')
    ? 'My soul to the Broker, payable when Lark is convicted. If I died first, he’d never collect. Think about who’d want that.'
    : 'Paper tells you why. Check the shelf in the study.' },
  { intent: 'note', match: P.note, reply: c => has(c, 'note')
    ? '“If you won’t save yourself, I will.” Somebody loved me enough to be stupid about it.'
    : 'Notes get thrown away in this flat. Look on the study floor.' },
  { intent: 'tea', match: P.tea, reply: () =>
    'Two cups. One with half a hive of honey in it. I know exactly one man who takes it like that.' },
  { intent: 'photo', match: P.photo, reply: () =>
    'Me and the kid, Samuel Ardent. See the halo in the mirror? Blessed. And the knife in his hand, blessed silver.' },
  { intent: 'diary', match: P.diary, reply: () =>
    'Wednesday: S., Hell’s Kitchen, nine. Friday: Sam, ten. He knows. Tell him anyway. I don’t remember writing either.' },
  { intent: 'card', match: P.card, reply: c => has(c, 'knife')
    ? 'Lark’s card says midnight. The clock says I stopped at eleven forty. He was late to his own murder.'
    : 'Lark’s calling card: Friday, midnight, don’t be late, Sunshine. He was here.' },

  { intent: 'motive', match: P.why, reply: c => has(c, 'contract') && has(c, 'note')
    ? 'The contract. If I died before Lark was convicted, the Broker gets nothing. Who wanted my soul safe more than I did?'
    : 'Why is the hard part. Bodies tell you how. Paper tells you why.' },

  { intent: 'about-lark', match: P.lark, reply: () =>
    'Count Lucien Lark. Vampire, nightclub owner, eleven victims, eleven jokers. My favourite enemy. Hearing’s Monday.' },
  { intent: 'about-odessa', match: P.odessa, reply: () =>
    'Odessa Vane. Witch on Bleecker Street, my ex. She turned my best hat into a toad. Knows every spell in the city.' },
  { intent: 'about-sam', match: P.sam, reply: () =>
    'Samuel Ardent. My partner, four years. Blessed, born that way. Says sorry to doors. I’d trust him with my life.' },
  { intent: 'about-broker', match: P.broker, reply: c => has(c, 'contract')
    ? 'Mr. Abernathy Sloane, the Broker. Buys one thing: souls. Apparently I sold him mine.'
    : 'The Broker of Hell’s Kitchen. Only deals in souls. Why do you ask? What have you found?' },

  { intent: 'thanks', match: P.thanks, reply: () => 'Don’t thank me. Solve my murder.' },
  { intent: 'insult', match: P.insult, reply: () => 'Charming. I’m dead and I still get better manners from the furniture.' },
];

/* ------------------------------------------------------------------ */
/* Odessa                                                               */
/* ------------------------------------------------------------------ */

const ODESSA: Rule[] = [
  { intent: 'hello', match: P.hello, reply: () => 'Yes, yes, hello. Make it quick, I have a cauldron on.' },
  { intent: 'who-are-you', match: P.whoAreYou, reply: () => 'Odessa Vane. Hex-breaker, Bleecker Street. And his ex, as you clearly know.' },
  { intent: 'accuse-odessa', match: new RegExp(`(you|odessa)[^.?!]*${ACCUSE.source}|${ACCUSE.source}[^.?!]*\\byou\\b`, 'i'), reply: () =>
    'If I wanted him dead he’d be a toad, not a corpse. Witchcraft burns green, darling. Look elsewhere.' },
  { intent: 'where', match: P.where, reply: () =>
    'Here. Friday at eleven forty every teacup in my shop cracked at once. I poured a drink. Two.' },
  { intent: 'verse', match: new RegExp(`${P.verse.source}|${P.door.source}|${P.grimoire.source}`, 'i'), reply: () =>
    'Any Warden’s Seal yields to the counter-verse in the Lesser Key of Doors. Bookshelf, green spine. Read it yourself.' },
  { intent: 'seal', match: /gold|seal|colou?r/i, reply: () =>
    'Gold? Gold is blessed hands only. No witch can cast it, no vampire can stand near it. Somebody with grace locked that door.' },
  { intent: 'bite', match: P.bite, reply: () => 'That was Thursday. A mistake. A mutual one. Never bring it up again.' },
  { intent: 'knife', match: P.knife, reply: () => 'Consecrated silver? That burns the undead. Your vampire couldn’t have held it. Think, darling.' },
  { intent: 'broker', match: P.broker, reply: () => 'Last week Elias was asking about Abernathy Sloane, the Broker. A demon who buys one thing: souls.' },
  { intent: 'mercy', match: /\b(memory|forget|mercy|kiss|why can'?t he remember)\b/i, reply: () =>
    'The blessed can give the Mercy. A kiss that takes the dying’s last memories so they can’t hurt. Sweet, if you like that sort of thing.' },
  { intent: 'sam', match: P.sam, reply: () => 'Sweet kid. Too sweet. Glows in mirrors. I pity him, working with Elias.' },
  { intent: 'lark', match: P.lark, reply: () => 'A grinning parlour trick with fangs. Elias was obsessed with him.' },
  { intent: 'who-killed', match: P.whoKilled, reply: () => 'I don’t know, and I won’t guess. I’m a witch, not a gossip.' },
  { intent: 'grief', match: /\b(sorry|sad|miss|love|grieve|care)\b/i, reply: () => 'I’m not grieving. I’m irritated. There’s a difference. Mostly.' },
];

/* ------------------------------------------------------------------ */
/* Samuel                                                               */
/* ------------------------------------------------------------------ */

const SAM_CONFESSION = [
  'I… yes. It was me. He sold his soul to the Broker, payable when Lark was convicted, and he wouldn’t rip it up.',
  'So I did it before the trial, so Hell could never take him. I gave him the Mercy so he wouldn’t remember it was me. Tell Eli I’m sorry. Name me at the Assize, so he can go on.',
] as const;

const SAMUEL: Rule[] = [
  { intent: 'hello', match: P.hello, reply: () => '…Eli? Is that you in there? Sorry. Who is this?' },
  { intent: 'who-are-you', match: P.whoAreYou, reply: () => 'Samuel Ardent. I was… I am Elias’s partner. Sorry, I’m not doing well.' },
  { intent: 'confess', match: new RegExp(`${ACCUSE.source}|${P.knife.source}|${P.note.source}|${P.contract.source}`, 'i'), reply: c =>
    c.confessionAllowed ? SAM_CONFESSION : null },
  { intent: 'where', match: P.where, reply: () => 'At the midnight vigil at St. Columba’s. All night. I lit a candle for… for everyone.' },
  { intent: 'tea', match: new RegExp(`${P.tea.source}|${P.diary.source}`, 'i'), reply: () => 'I stopped by at ten, just for an hour. He was fine when I left. He was fine.' },
  { intent: 'knife', match: P.knife, reply: () => 'My knife? I… I lost it weeks ago. Please, ask me something else.' },
  { intent: 'seal', match: P.seal, reply: () => 'A gold seal? I wouldn’t know about that.' },
  { intent: 'accused', match: ACCUSE, reply: () => 'Me? I loved him like a brother. Please. It was Lark, it had to be Lark.' },
  { intent: 'lark', match: P.lark, reply: () => 'Lark did this. He has to have done this. Eli was going to put him away on Monday.' },
  { intent: 'odessa', match: P.odessa, reply: () => 'Miss Vane? She’d never. She still keeps his hat. The toad, I mean.' },
  { intent: 'broker', match: P.broker, reply: () => 'The Broker? Why… why would you ask me about him? I don’t know anything about that.' },
  { intent: 'limbo', match: /\b(limbo|assize|forget|memory|remember|mercy)\b/i, reply: () =>
    'Limbo? He can’t remember? No. No, that’s not how it was supposed to… I have to go.' },
];

/* ------------------------------------------------------------------ */
/* Lucien Lark                                                          */
/* ------------------------------------------------------------------ */

const LUCIEN: Rule[] = [
  { intent: 'hello', match: P.hello, reply: () => 'A visitor on the dead man’s line! Speak up, darling, the night is short.' },
  { intent: 'who-are-you', match: P.whoAreYou, reply: () => 'Count Lucien Lark, proprietor of the Velvet Coffin. Your detective’s favourite nightmare.' },
  { intent: 'accused', match: ACCUSE, reply: () => 'Me? Somebody stole my punchline! I was going to win our little game, not end it.' },
  { intent: 'card', match: P.card, reply: () => 'Friday, midnight, don’t be late, Sunshine. I came to play, but the flat hummed like a church choir. Couldn’t pass the mat.' },
  { intent: 'where', match: new RegExp(`${P.where.source}|what did you see|anyone else|who else|saw`, 'i'), reply: () =>
    'From the roof across the alley, a little before midnight? A weeping little bird in white, all droopy feathers, climbing down his fire escape. Riddle me that.' },
  { intent: 'knife', match: P.knife, reply: () => 'A knife? Darling, I have teeth. And blessed silver? I’d sooner hold a sunrise.' },
  { intent: 'tribunal', match: /\b(tribunal|hearing|monday|witness|trial|conviction)\b/i, reply: () => 'Monday? No living witnesses, darling. I expected to walk out whistling.' },
  { intent: 'sam', match: P.sam, reply: () => 'The saintly little partner? Such a bright boy. Very bright. Practically glows.' },
  { intent: 'odessa', match: P.odessa, reply: () => 'The witch! She hexed my coat once. I adore her. From a distance.' },
  { intent: 'who-killed', match: P.whoKilled, reply: () => 'Now where’s the fun in telling? Ask yourself who can hold blessed silver, Mister Grumpy’s little helper.' },
];

const RULES: Record<Character, Rule[]> = { elias: ELIAS, odessa: ODESSA, samuel: SAMUEL, lucien: LUCIEN };

const FALLBACK: Record<Character, readonly string[]> = {
  elias: [], // Elias falls back to an objective hint, see below.
  odessa: [
    'I don’t have time for riddles. Ask me about the seal, the spell or the Broker.',
    'Speak plainly or hang up. I bill by the minute.',
  ],
  samuel: [
    'I… I’m sorry, I don’t understand. Is this about Eli?',
    'Please, I can’t talk about this now. Ask me something else.',
  ],
  lucien: [
    'How deliciously vague! Ask me something wicked.',
    'Darling, you’re boring me. Ask about Friday, ask about my card, ask about what I saw.',
  ],
};

/* ------------------------------------------------------------------ */
/* Public API                                                           */
/* ------------------------------------------------------------------ */

/**
 * Answer without an LLM. `objectFollowup` is the focused object's existing `followup`
 * line from the catalogue (used for "what's this?" while looking at something).
 */
type FollowupKind = 'why' | 'sure' | 'more';
/** Short questions that only make sense as a follow-up to the last one. */
export function followupKind(said: string): FollowupKind | null {
  const t = said.toLowerCase().replace(/[^a-z' ]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t || t.split(' ').length > 7) return null;
  if (/^(why|how come|how so|what makes you (say|think) (that|so)|what for|on what grounds|because of what)\b/.test(t)) return 'why';
  if (/^(are you sure|really|you sure|seriously|says who|you think so|is that right|for real)\b/.test(t)) return 'sure';
  if (/^(and|so|then|what else|tell me more|go on|like what|such as|meaning|what do you mean)\b|\b(him|her|them|that|it)$/.test(t)) return 'more';
  return null;
}
/** Answers to follow-ups, keyed by the previous question's intent. Return null to treat it as a fresh question. */
const FOLLOWUPS: Partial<Record<Character, Record<string, (k: FollowupKind, c: ScriptContext, s: Stage) => string | null>>> = {
  elias: {
    'who-killed': (k, c, s) => {
      if (s === 'sealed' || s === 'open') return k === 'sure'
        ? 'Sure as a dead man can be. Who else leaves his calling card under my door the night I die?'
        : 'Two years I chased him, and Monday the Nocturne Tribunal hears my case against him. He signs his work with a joker card, and there was one under my door. Motive, habit and a grin.';
      if (s === 'body') return 'Because blessed silver burns a vampire’s hand to the bone. Whoever held that knife had grace in their hands, not fangs.';
      return c.confirmationAllowed ? null : 'Paper tells you why. The study shelf, the floor. Read what was left behind.';
    },
    'accuse-lark': (k, _c, s) => s === 'sealed' || s === 'open'
      ? 'The joker card, genius. Two years of them, and the Tribunal on Monday. He had every reason to want me quiet.'
      : 'I wanted it to be Lark. But the knife is blessed silver. He couldn’t have held it.',
    'how-die': (_k, c) => has(c, 'knife') ? 'A knife, close up, from somebody I let in. That’s the part that keeps me up. Not that I sleep.' : 'I don’t remember it. That’s the problem. Find my body and we’ll both know.',
    'who-am-i': () => 'Because I needed hands, and you knocked. Then you hit your head on my floor. Call it fate. I call it convenient.',
  },
};

export function scriptedReply(
  character: Character,
  text: string,
  ctx: ScriptContext,
  objectFollowup?: string,
): ScriptedReply {
  const s = stageOf(ctx);
  const said = text.trim();
  // A short follow-up ("why him?", "how come?", "are you sure?") answers the previous question's thread.
  const kind = followupKind(said);
  if (kind && ctx.previous) {
    const { previous, ...fresh } = ctx;
    const before = scriptedReply(character, previous, fresh, objectFollowup).intent;
    const answer = FOLLOWUPS[character]?.[before]?.(kind, ctx, s);
    if (answer) return { reply: answer, intent: `${before}:${kind}` };
  }
  for (const rule of RULES[character]) {
    if (!rule.match.test(said)) continue;
    const lines = rule.reply(ctx, s);
    if (lines == null) continue;
    // Multi-line replies (Sam's confession) are joined; the caller may split on '\n'.
    const reply = typeof lines === 'string' ? lines
      : rule.intent === 'confess' ? lines.join('\n') : pick(lines, ctx.turn);
    return { reply, intent: rule.intent };
  }
  if (character === 'elias') {
    if (objectFollowup && P.thisThing.test(said)) {
      return { reply: objectFollowup, intent: 'focused-object' };
    }
    return { reply: eliasHint(ctx, s), intent: 'hint' };
  }
  return { reply: pick(FALLBACK[character], ctx.turn), intent: 'fallback' };
}

/** Every fixed line, per character, for pre-generating voice files. */
export function allScriptedLines(): Record<Character, string[]> {
  const contexts: ScriptContext[] = [];
  const clueSets: string[][] = [[], ['card'], ['knife'], ['knife', 'photo'], ['knife', 'contract'], ['knife', 'contract', 'note', 'feather', 'photo']];
  for (const clues of clueSets) for (const studyOpen of [false, true]) for (const spellKnown of [false, true])
    for (const confirmationAllowed of [false, true]) for (const inspected of [[], ['letters']])
      for (const calls of [[], ['odessa']]) for (const turn of [0, 1])
        contexts.push({ focusId: null, studyOpen, spellKnown, clues, inspected, calls, confirmationAllowed, confessionAllowed: confirmationAllowed, turn });
  const out = {} as Record<Character, string[]>;
  for (const ch of Object.keys(RULES) as Character[]) {
    const set = new Set<string>();
    for (const c of contexts) {
      for (const rule of RULES[ch]) {
        const l = rule.reply(c, stageOf(c));
        if (l == null) continue;
        (typeof l === 'string' ? [l] : [...l]).forEach(x => set.add(x));
      }
      if (ch === 'elias') set.add(eliasHint(c, stageOf(c)));
    }
    FALLBACK[ch].forEach(x => set.add(x));
    out[ch] = [...set];
  }
  return out;
}
