/**
 * The murder of Elias Crane: every object, clue, rule and line of scripted dialogue.
 * Independent of React and Three.js so the rules stay testable. The human-readable
 * version of this story is story.md (and characters.md for the people).
 */
export type ClueId = 'card'|'casefile'|'diary'|'cups'|'photo'|'seal'|'knife'|'bite'|'feather'|'contract'|'note';
export type SuspectId = 'odessa'|'samuel'|'lucien';
export type GameState = { clues:ClueId[]; inspected:string[]; studyOpen:boolean; spellKnown:boolean; calls:SuspectId[]; wrongAnswers:number; ending:'released'|'bound'|null; position:[number,number]; yaw:number; studyEntered:boolean; playSeconds:number; discussed?:string[]; notes?:Record<string,string>; opened?:string[]; testimony?:Testimony[] };
/** A suspect's own words on the telephone, kept in the casebook so you can replay them. */
export type Testimony={who:SuspectId;text:string};
export const TESTIMONY_PER_SUSPECT=4;
export function recordTestimony(state:GameState,who:SuspectId,text:string):GameState{const t=text.trim();if(!t)return state;const all=(state.testimony??[]).filter(x=>!(x.who===who&&x.text===t));const mine=[...all.filter(x=>x.who===who),{who,text:t}].slice(-TESTIMONY_PER_SUSPECT);return{...state,testimony:[...all.filter(x=>x.who!==who),...mine]};}
export const freshState=():GameState=>({clues:[],inspected:[],studyOpen:false,spellKnown:false,calls:[],wrongAnswers:0,ending:null,position:[-2.6,6.3],yaw:Math.PI,studyEntered:false,playSeconds:0,discussed:[],notes:{}});
export const SAVE_KEY='occultic-noir-v3';

/** Elias wakes the player after the possession. Spoken in the player's head. */
export const INTRO=[
 'Up. Up, idiot. You’ve been drooling on my rug for an hour.',
 'You’re the neighbour from 4B. You knocked about the smell, I needed a body, you had one. Possession’s a rough ride. You hit your head on the way down, so if this city looks strange, that’s the concussion. And the magic. Mostly the magic.',
 'Elias Crane, private detective. Somebody murdered me Friday night. It’s Sunday. Nobody’s come looking, because nobody works weekends, including, apparently, my killer’s conscience.',
 'Tomorrow at dawn the afterlife court weighs me. No killer, no reason, and they file me under Limbo forever. Somebody wiped the night clean out of my head.',
 'It was Lark. The vampire. I’d bet my soul on it, if I still had collateral. My body’s in the study and the study’s sealed with a spell. Get me in there, genius.',
];
export const CASE_FILE={
 premise:['You are the neighbour from apartment 4B. Elias Crane, a private detective of the occult, was murdered in his study on Friday night, and his ghost has possessed you.','The possession left you concussed: magic, witches and vampires are real in this New York, and you remember none of it.','At dawn on Monday the afterlife court judges Crane. If he cannot say who killed him and why, he goes to Limbo.'],
 objective:'Get into the sealed study, find out who killed Elias Crane and why, then name the killer with proof of both.',
};

type Clue={title:string;detail:string;note:string;who?:SuspectId[];why?:SuspectId[]};
/** `who` = puts that person at the killing; `why` = gives that person the reason. Proof needs one of each. */
export const clues:Record<ClueId,Clue>={
 card:{title:'Joker card under the door',detail:'A joker playing card with a grin painted on in red. On the back, in looping violet ink: “Friday. Midnight. Don’t be late, Sunshine. — L.”',note:'Lark’s calling card. He was here, the grinning leech. Case closed. Probably.',who:['lucien']},
 casefile:{title:'The Lark file',detail:'Two years of notes on Count Lucien Lark: eleven victims, eleven joker cards. A hearing before the Nocturne Tribunal is set for Monday. In red pencil: “No living witnesses. Need the dead to talk. — See S.”',note:'Every one of those cards was a dare. He’d have hated losing. Enough to kill me? He’d have enjoyed it.',why:['lucien']},
 diary:{title:'Elias’s pocket diary',detail:'Wednesday is blank but for “S. — Hell’s Kitchen, 9 pm.” Friday reads: “Sam, 10 pm. He knows. Tell him anyway.”',note:'Sam came by Friday. Of course he did. He always does. Knows what, though?',who:['samuel']},
 cups:{title:'Two teacups',detail:'Two cups by the kettle. One plain, one with a thick crust of honey at the bottom, far more honey than any sane person takes.',note:'I don’t make tea for people. I made tea for somebody who takes his with half a hive. I know exactly one man like that.',who:['samuel']},
 photo:{title:'Photograph: Crane & Ardent',detail:'Elias and a young man with a shy smile on the precinct steps. The young man holds up a silver knife with a feather engraved on the hilt. In the mirror behind them, a faint ring of light over his head. Inscribed: “Partners, always. — S.”',note:'The kid’s first case. He bought that knife from a monk with his first pay packet. Blessed silver, he said. For the bad ones.',who:['samuel']},
 seal:{title:'The gold Warden’s Seal',detail:'A ring of light burned across the study door, symbols turning slowly inside it. It is the colour of church gold, not witch-green, not hell-red.',note:'A Warden’s Seal. Somebody locked me in with myself. Considerate.',who:['samuel']},
 knife:{title:'The knife',detail:'Silver, still faintly warm to the touch, a feather engraved on the hilt. Buried in Elias Crane’s chest. Consecrated silver burns the undead; no vampire could have held it.',note:'A knife. Lark has teeth. He’d never use cutlery. He’d be insulted. I’m insulted on his behalf.',who:['samuel']},
 bite:{title:'A bite mark',detail:'Two neat punctures on the side of Elias’s neck, already healed over before he died.',note:'That’s Odessa. She bites when she’s annoyed. Thursday was… a whole thing. Moving on.',who:['odessa']},
 feather:{title:'A white feather',detail:'A long white feather caught on the study window sill by the fire escape. It gives off a faint light, like a candle behind frosted glass.',note:'Pigeons don’t glow. Whoever left by the fire escape had better feathers than a pigeon.',who:['samuel']},
 contract:{title:'The Broker’s contract',detail:'Signed in Elias’s blood, countersigned by Mr. Abernathy Sloane, Broker of Hell’s Kitchen: “The ghosts of Lucien Lark’s victims shall be compelled to testify. In exchange the soul of Elias Crane is forfeit to the Broker, payable upon Lark’s conviction.”',note:'I sold my soul to put Lark away. I don’t remember signing it. I can see why I’d want to forget.',why:['samuel']},
 note:{title:'A crumpled note',detail:'Kind, careful handwriting, smudged with tears: “Eli — rip it up. Please. If you won’t save yourself, I will. — S.”',note:'“If you won’t save yourself, I will.” Somebody loved me enough to be stupid about it.',why:['samuel']},
};
/** Casebook and HUD wording: a short label, one plain sentence, which question it helps answer, and who it names outright.
 * `mentions` only lists people the clue itself names, so the casebook never does the deduction for the player. */
export type CaseQuestion='who'|'how'|'why';
export const clueInfo:Record<ClueId,{label:string;short:string;section:CaseQuestion;mentions?:SuspectId[]}>={
 card:{label:'Joker card',short:'Lark’s calling card: he meant to visit on Friday at midnight.',section:'who',mentions:['lucien']},
 diary:{label:'Pocket diary',short:'Sam visited on Friday at 10 pm. On Wednesday Elias met “S.” in Hell’s Kitchen.',section:'who',mentions:['samuel']},
 cups:{label:'Two teacups',short:'Elias made tea for a guest who takes far too much honey.',section:'who'},
 photo:{label:'Photograph',short:'Elias and his partner Sam. Sam holds a silver knife with a feather on the hilt.',section:'who',mentions:['samuel']},
 bite:{label:'Bite mark',short:'An old bite on his neck. Odessa’s, from Thursday.',section:'who',mentions:['odessa']},
 feather:{label:'White feather',short:'A glowing white feather on the study window sill, by the fire escape.',section:'who'},
 knife:{label:'The knife',short:'He was stabbed with a blessed silver knife. No vampire could hold it.',section:'how'},
 seal:{label:'Gold seal',short:'The study was sealed with gold light: blessed magic, not a witch’s green.',section:'how'},
 casefile:{label:'Lark file',short:'Elias was building a case against Lark. The hearing is on Monday.',section:'why',mentions:['lucien']},
 contract:{label:'Soul contract',short:'Elias sold his soul to the Broker, payable when Lark is convicted.',section:'why'},
 note:{label:'Crumpled note',short:'“If you won’t save yourself, I will.” Signed “S.”',section:'why'},
};
export const CASE_QUESTIONS:{id:CaseQuestion;title:string;ask:string}[]=[
 {id:'who',title:'Who?',ask:'Who was here, and who could have done it?'},
 {id:'how',title:'How?',ask:'How was he killed, and how was the study sealed?'},
 {id:'why',title:'Why?',ask:'What reason could anyone have?'},
];
export const suspects:{id:SuspectId;name:string;role:string;description:string;initials:string}[]=[
 {id:'odessa',name:'Odessa Vane',role:'THE WITCH · HIS EX',description:'Hex-breaker of Bleecker Street. Bitter. Knows every spell in the city.',initials:'OV'},
 {id:'samuel',name:'Samuel Ardent',role:'THE ANGEL · HIS PARTNER',description:'Blessed, gentle, devoted. Elias trusts him with his life.',initials:'SA'},
 {id:'lucien',name:'Count Lucien Lark',role:'THE VAMPIRE · HIS NEMESIS',description:'Serial killer. Owns the Velvet Coffin. Elias’s favourite enemy.',initials:'LL'},
];

export type ObjectAction='phone'|'accuse';
export type ObjectStory={name:string;room:string;lines:string[];followup:string;clue?:ClueId;small?:boolean;action?:ObjectAction};
export const objects:Record<string,ObjectStory>={
 door:{name:'Front door',room:'ENTRY HALL',lines:['The front door. You came through it on Sunday to complain about the smell. Fair complaint.','Salt line on the threshold. Keeps the small stuff out. Didn’t keep out whoever got me.'],followup:'The way out. Don’t take it. We have a deadline.'},
 letters:{name:'Card under the door',room:'ENTRY HALL',clue:'card',small:true,lines:['A joker. That’s Lark’s signature: he leaves one on every body he makes.','“Friday. Midnight. Don’t be late, Sunshine.” He called me Sunshine. I want that on the record as harassment.'],followup:'Lark was at my door Friday at midnight. If that isn’t a confession, it’s an invitation.'},
 coat:{name:'Hanging overcoat',room:'ENTRY HALL',lines:['My coat. Pockets full of salt, chalk and receipts I was never reimbursed for.'],followup:'Put it on if you’re cold. I’m past caring.'},
 fedora:{name:'Battered fedora',room:'ENTRY HALL',lines:['My second-best hat. The best one is a toad now. Odessa. Long story. Short temper.'],followup:'It survived me. Hats always do.'},
 newspapers:{name:'Stacked newspapers',room:'ENTRY HALL',lines:['“GRINNING COUNT STRIKES AGAIN: ELEVENTH JOKER FOUND.” That’s Lark.','“Tribunal to hear Lark case Monday.” I got him a hearing. I don’t remember how I meant to win it.'],followup:'Yesterday’s headlines. Tomorrow’s fish wrap. My life’s work.'},
 desk:{name:'Desk drawer',room:'LIVING ROOM',clue:'diary',small:true,lines:['My pocket diary. Let’s see what I did with my last week.','Wednesday: “S., Hell’s Kitchen, nine.” Friday: “Sam, ten. He knows. Tell him anyway.” I don’t remember writing either.'],followup:'Sam was here Friday. Wednesday I was somewhere in Hell’s Kitchen. Neither one rings a bell.'},
 typewriter:{name:'Typewriter',room:'LIVING ROOM',lines:['A report I never finished: “Re: L. Lark. Witnesses: none living. Proposed remedy:” and then nothing.','I stopped mid-sentence. Story of my weekend.'],followup:'“Proposed remedy.” Whatever it was, I didn’t want to type it.'},
 board:{name:'Corkboard: the Lark file',room:'LIVING ROOM',clue:'casefile',lines:['Two years of Lark. Eleven victims, eleven jokers, one very tired detective.','Hearing Monday before the Nocturne Tribunal. And in my writing: “Need the dead to talk. See S.” Who’s S? Besides the obvious.'],followup:'Red string, red pencil, red eyes. Lark is the only man in this city who’d have enjoyed killing me.'},
 lore:{name:'Green grimoire',room:'LIVING ROOM',lines:['The Lesser Key of Doors. Odessa gave me this. Back when she gave me things that weren’t curses.','Dog-eared page: Warden’s Seals. “Any seal of warding yields to the counter-verse, spoken whole, by the mouth that means it.”','Here: “By salt and by silver, by candle and key, what was sealed in the dark, now open for me.”','Go to the study door and say it out loud. Clearly. Like a person who didn’t just hit their head.'],followup:'“By salt and by silver, by candle and key, what was sealed in the dark, now open for me.” Out loud, at the door. Try not to mumble.'},
 bourbon:{name:'Bourbon cart',room:'LIVING ROOM',lines:['Half a bottle of rye. I left half. That’s how you know something was wrong.'],followup:'Don’t. You’re concussed. I’m dead. One of us has to be responsible.'},
 chair:{name:'Worn armchair',room:'LIVING ROOM',lines:['My chair. The only thing in this city that never asked me for anything.'],followup:'Sit if you want. It’s seen worse.'},
 window:{name:'Rain-streaked window',room:'LIVING ROOM',lines:['The Velvet Coffin’s sign, across the river and up. Lark keeps the lights on just for me. Sweet.'],followup:'Rain on the glass. Somewhere out there my killer is sleeping fine.'},
 record:{name:'Record player',room:'LIVING ROOM',lines:['Billie on the turntable. I play her when a case goes bad. She’s been on a lot.'],followup:'Good records outlive bad men. Small mercies.'},
 telephone:{name:'Telephone',room:'LIVING ROOM',action:'phone',lines:['My telephone. It still works, which is more than I can say for me.','Three numbers on the card. My ex, who’s a witch. My partner, who’s a saint. And my nemesis, who’s a vampire. Pick your poison.'],followup:'Call somebody. The dead can’t, the concussed can.'},
 ashtray:{name:'Ashtray',room:'LIVING ROOM',lines:['Six butts, all mine. I smoke when I’m deciding something. I must have been deciding something big.'],followup:'Cold ashes. Cold trail.'},
 study:{name:'Sealed study door',room:'LIVING ROOM',clue:'seal',lines:['There it is. My study. And a ring of gold light across the door like a halo with a grudge.','A Warden’s Seal. It won’t budge for fists, shoulders or pleading. I tried all three. I don’t have any of them anymore.','Spells like that have counter-verses. I kept a book of them. Bookshelf, somewhere. I had people for this part.'],followup:'Gold light. I’d have bet on green. Don’t ask me why that bothers me.'},
 kettle:{name:'Kettle and two cups',room:'KITCHEN',clue:'cups',small:true,lines:['Two cups. I don’t make tea for people. I make tea for one person.','That one’s more honey than tea. Sam takes it like that. I tell him it’ll rot his halo.'],followup:'Sam was here, drinking tea. Hardly a crime. Unless the tea was terrible.'},
 icebox:{name:'Icebox',room:'KITCHEN',lines:['Milk gone sour, a lemon and a jar of grave dirt. Don’t eat the grave dirt.'],followup:'A bachelor’s still life with occult garnish.'},
 tub:{name:'Clawfoot tub',room:'BATHROOM',lines:['The tub. I did my best thinking in here. Also my worst singing.'],followup:'Dry as a sermon.'},
 cabinet:{name:'Medicine cabinet',room:'BATHROOM',lines:['Aspirin, a razor, holy water in a mouthwash bottle. Don’t gargle the wrong one.'],followup:'Take an aspirin for that head. On me.'},
 bed:{name:'Unmade bed',room:'BEDROOM',lines:['I didn’t sleep here Friday. The sheets would tell you if I had. Sheets are terrible liars.'],followup:'An excellent place to avoid thinking. Too late now.'},
 nightstand:{name:'Nightstand',room:'BEDROOM',lines:['Rosary, revolver, crossword. The holy trinity of a man who doesn’t sleep.'],followup:'Seven down: “Mortal coil, shuffled.” I never finished it either.'},
 wardrobe:{name:'Wardrobe',room:'BEDROOM',lines:['Three identical suits. I’m a man of simple tastes and complicated enemies.'],followup:'Nothing in there but moths, and they’re on my side.'},
 lockbox:{name:'Brass lockbox',room:'BEDROOM',small:true,lines:['My old police badge. They let me keep it when I quit. They were glad to see me go.'],followup:'Elias Crane, detective first grade. Dead last grade.'},
 portrait:{name:'Framed photograph',room:'BEDROOM',clue:'photo',small:true,lines:['Me and the kid. Samuel Ardent. My partner. Four years and he still says sorry to doors.','See that faint ring of light over his head? Blessed. Born that way. And that knife he’s holding: blessed silver, for the bad ones.'],followup:'Saint Sam. The only person in this city I’d trust with my life.'},
 books:{name:'Contract on the study shelf',room:'BACK STUDY',clue:'contract',small:true,lines:['Parchment. Signed in blood, and the blood is mine. Countersigned by Mr. Abernathy Sloane, the Broker of Hell’s Kitchen.','“The ghosts of Lark’s victims shall testify. In exchange, the soul of Elias Crane, payable upon Lark’s conviction.”','I sold my soul to win a court case. That’s… actually very me. I just don’t remember doing it.'],followup:'My soul for his conviction. I’d have done it. Apparently I did.'},
 note:{name:'Crumpled note',room:'BACK STUDY',clue:'note',small:true,lines:['A note, balled up and thrown. Kind handwriting. The ink has run where somebody cried.','“Eli, rip it up. Please. If you won’t save yourself, I will. S.”'],followup:'“If you won’t save yourself, I will.” Somebody wanted me out of that contract badly.'},
 feather:{name:'White feather',room:'BACK STUDY',clue:'feather',small:true,lines:['A feather on the sill, by the fire escape. White. Glowing, faintly.','Pigeons don’t glow. Whoever went out that window had better feathers than a pigeon.'],followup:'A glowing feather. I know exactly one person who sheds light. I don’t like where that thought goes.'},
 circle:{name:'Chalk circle',room:'BACK STUDY',lines:['A summoning circle. I drew this. For a meeting with something that doesn’t use doors.'],followup:'You only draw one of those to do business with Hell.'},
 clock:{name:'Stopped clock',room:'BACK STUDY',lines:['Twenty to midnight. The clock stopped when I did. Professional courtesy.'],followup:'Eleven forty, Friday. Twenty minutes before Lark’s little appointment.'},
 body:{name:'Elias Crane’s body',room:'BACK STUDY',clue:'knife',lines:['That’s me. Two days on the floorboards and nobody closed my eyes. Rude.','A knife. In my chest. Silver, a feather on the hilt.','Lark has teeth. He wouldn’t use a knife; he’d be insulted. And blessed silver would burn his hand to the bone.','So it wasn’t Lark. Then who, genius? Look around. Look closer.'],followup:'Still me. Still waiting for somebody to say the right name.'},
};
/** Second look at the body: the bite mark gag. */
export const BITE_LINES=['Wait, look at my neck. Two little punctures.','Before you get excited: that’s Odessa. She bites when she’s annoyed. Thursday was… a whole thing. We’re not discussing Thursday.'];

export const puzzles={maximumWrong:1,killer:'samuel' as SuspectId,
 sealedStudy:['The seal hums. Fists won’t open it. Words will. Find the counter-verse.'],
 wrongSpell:['The seal flickers and sulks. Nearly, maybe. Go back to the grimoire, out loud, every word.'],
 openedStudy:['The gold ring cracks like ice and falls away in sparks.','The study’s open. My body’s in there. So’s the truth, probably. Go on. I’ll try not to scream.'],
 notYet:['You don’t know enough yet. Get into the study and look at what’s left of me.'],
 released:['Samuel. The kid. With his own blessed knife.','He killed me before Lark’s conviction so the Broker could never collect. He saved my soul the only way I left him. Then he kissed my forehead and took the memory, so I wouldn’t die hating him.','I should hate him. I can’t. I’ll tell the afterlife court his name and his reason, and they’ll let me go on.','Thanks, 4B. You’re still an idiot. You’re my idiot. Go home, take an aspirin, and if a young man with a halo knocks, tell him I said… tell him I know.'],
 bound:['That’s the verdict you’re giving the afterlife court? Then that’s the one they hear. They only listen once.','Dawn’s coming and I’ve got nothing to tell them. Limbo, then. Grey rooms, no clocks, no doors.','Go home, neighbour. Forget me. You’re good at forgetting.'],
};

/** The counter-verse from the green grimoire. Any five of its seven key words count, so speech-to-text can be imperfect. */
export const SPELL='By salt and by silver, by candle and key, what was sealed in the dark, now open for me.';
const SPELL_WORDS=[/\bsalt/i,/\bsilver/i,/\bcandle/i,/\bkey/i,/\bseal/i,/\bdark/i,/\bopen/i];
/** How many of the verse's key words a transcript contains. */
export function spellWordCount(transcript:string){return SPELL_WORDS.filter(w=>w.test(transcript)).length;}
export function spellMatches(transcript:string){return spellWordCount(transcript)>=5;}
export function recite(state:GameState,transcript:string):{state:GameState;opened:boolean;lines:string[]}{
 if(state.studyOpen)return{state,opened:false,lines:[]};
 if(!spellMatches(transcript))return{state,opened:false,lines:puzzles.wrongSpell};
 return{state:{...state,studyOpen:true,spellKnown:true},opened:true,lines:puzzles.openedStudy};
}

export type Inspection={state:GameState;lines:string[];modal?:ObjectAction|undefined;newClues:ClueId[]};
export function inspect(state:GameState,id:string):Inspection{
 const o=objects[id];if(!o||state.ending||o.room==='BACK STUDY'&&!state.studyOpen)return{state,lines:[],newClues:[]};
 let next={...state,inspected:[...new Set([...state.inspected,id])]};const newClues:ClueId[]=[];
 // Looking inside a door prop for the first time opens it.
 if(isDoorProp(id)&&!state.inspected.includes(id))next.opened=[...new Set([...(state.opened??[]),id])];
 const add=(c:ClueId)=>{if(!next.clues.includes(c)){newClues.push(c);next={...next,clues:[...next.clues,c]};}};
 if(id==='study'&&state.studyOpen)return{state:next,lines:[o.followup],newClues};
 if(id==='lore')next.spellKnown=true;
 // Looking at the body again finds the bite mark.
 if(id==='body'&&state.inspected.includes('body')&&!state.clues.includes('bite')){add('bite');return{state:next,lines:BITE_LINES,newClues};}
 if(o.action==='accuse')return{state:next,lines:canAccuse(state)?o.lines:puzzles.notYet,newClues,modal:canAccuse(state)?'accuse':undefined};
 if(o.clue)add(o.clue);
 return{state:next,lines:state.inspected.includes(id)?[o.followup]:o.lines,newClues,modal:o.action==='phone'?'phone':undefined};
}
export function markCalled(state:GameState,who:SuspectId):GameState{return state.calls.includes(who)?state:{...state,calls:[...state.calls,who]};}
export function canAccuse(state:GameState){return!state.ending&&state.studyOpen&&state.clues.includes('knife');}
/** Proof = one clue showing who did it plus one showing why. */
export function proves(suspect:string,evidence:ClueId[]){if(evidence.length!==2||new Set(evidence).size!==2)return false;return evidence.some(c=>clues[c].who?.includes(suspect as SuspectId))&&evidence.some(c=>clues[c].why?.includes(suspect as SuspectId));}
export type MotiveId='trial'|'soul'|'jealousy'|'revenge';
/** The four motives offered at the verdict. Written with equal weight so the right one doesn't stand out. */
export const motives:{id:MotiveId;title:string;detail:string;words:RegExp}[]=[
 {id:'trial',title:'To protect Lark',detail:'The killer didn’t want the vampire to stand trial on Monday, so the man building the case had to go.',words:/\b(trial|tribunal|protect(ing)? (lark|the vampire|him)|keep (lark|the vampire) free|stop the (case|trial|hearing))\b/i},
 {id:'soul',title:'To save Elias’s soul',detail:'Elias had sold his soul to the Broker, payable when Lark was convicted. Dying first meant it could never be collected.',words:/\b(soul|contract|broker|sloane|deal|pact|bargain|hell|damn(ed|ation)?|collect(ed)?|save[sd]? (him|elias|his))\b/i},
 {id:'jealousy',title:'Jealousy',detail:'Over Odessa, or over the partnership: somebody wanted what Elias had.',words:/\b(jealous(y)?|envy|envious|odessa|love|lover|girlfriend)\b/i},
 {id:'revenge',title:'Revenge',detail:'Elias had wronged them once too often, and they wanted him gone.',words:/\b(revenge|vengeance|grudge|hate[ds]?|hatred|wronged|get back at|payback)\b/i},
];
/** Which motive a spoken or typed explanation means, or null if none or more than one. */
export function heardMotive(transcript:string):MotiveId|null{const hits=motives.filter(m=>m.words.test(transcript));return hits.length===1?hits[0]!.id:null;}
/** Why the verdict failed: Elias's first line in the Limbo ending. */
export function rejection(suspect:string,evidence:ClueId[],motive:MotiveId|''=''){
 if(suspect==='lucien')return'Lark? I was stabbed with blessed silver, genius. Lark has teeth, and that knife would’ve burned his hand off. Not him.';
 if(suspect==='odessa')return evidence.includes('bite')?'The bite’s Odessa’s, sure. Biting isn’t stabbing. And she’d never waste a good curse on a knife.':'Odessa would curse me, not stab me. And her magic burns green. That seal was gold.';
 if(motive&&motive!=='soul')return motive==='trial'?'Sam, protecting Lark? The kid hated Lark more than I did. That’s not why.':motive==='jealousy'?'Jealous? Sam? Of what, my bourbon? That’s not why.':'Revenge? I never wronged that kid a day in his life. That’s not why.';
 if(!evidence.some(c=>clues[c].who?.includes('samuel')))return'Sam? Then where’s the proof he was the one? Nothing you showed puts his hand on that knife.';
 if(!evidence.some(c=>clues[c].why?.includes('samuel')))return'Sam? You said why, but you showed me nothing that proves it.';
 return'That’s not proof. That’s a hunch wearing a hat.';
}
/** The verdict: one chance. Right person, the right motive, and two pieces of proof (who and why). */
export function accuse(state:GameState,suspect:string,evidence:ClueId[],motive:MotiveId|''=''):GameState{if(!canAccuse(state)||!motive||evidence.length!==2||new Set(evidence).size!==2||evidence.some(c=>!state.clues.includes(c)))return state;if(suspect===puzzles.killer&&motive==='soul'&&proves(suspect,evidence))return{...state,ending:'released'};const wrongAnswers=state.wrongAnswers+1;return{...state,wrongAnswers,ending:wrongAnswers>=puzzles.maximumWrong?'bound':null};}
export function caseProgress(state:Pick<GameState,'clues'|'studyOpen'|'ending'|'calls'>){const parts=[`${state.clues.length} of ${Object.keys(clues).length} pieces of evidence found`];parts.push(state.studyOpen?'study open':'study sealed');parts.push(`${state.calls.length} of 3 people called`);if(state.ending)parts.push('case closed');return parts.join(' · ');}

export function objective(state:GameState){
 if(state.ending)return'The afterlife court has its answer';
 // Story order: the card first (only skipped once it was actually looked at), then the grimoire, then the verse.
 if(!state.studyOpen&&!state.clues.includes('card'))return'Look at the card under the front door, then hold V and ask Elias about it';
 if(!state.studyOpen&&!state.spellKnown)return'Find a way through the spell sealing the study. Search the bookshelf, or call someone who knows magic';
 if(!state.studyOpen)return'Stand at the sealed study door and recite the counter-verse: hold V and say it';
 if(!state.clues.includes('knife'))return'Go into the study and examine Elias’s body';
 const who=state.clues.some(c=>clues[c].who?.includes('samuel')),why=state.clues.some(c=>clues[c].why?.includes('samuel'));
 if(!who||!why)return'Search the study and the apartment. Find who did it and why. The phone still works';
 return'When you’re sure, open the casebook and give your verdict to their face: the name, then your best proof. You get one chance';
}
export function hint(state:GameState){
 if(!state.studyOpen&&!state.spellKnown)return'I kept a green book of spells on the living room shelf. Or ring Odessa; she loves explaining things to people.';
 if(!state.studyOpen)return'You have the words. Go to the study door and say them like you mean it.';
 if(!state.clues.includes('knife'))return'My body’s in the study. Go and look. I’ll close my eyes. Figuratively.';
 if(!state.clues.includes('contract')&&!state.clues.includes('note'))return'The shelf in the study, and the floor. Paper tells you why. Bodies only tell you how.';
 if(!state.clues.some(c=>clues[c].who?.includes('samuel')&&c!=='seal'))return'Whose knife is that? Somebody in this flat has a photograph. And somebody drank tea here Friday.';
 return'Ring the people who knew me. Ask them where they were. Somebody’s lying, and they’re bad at it.';
}

const isClue=(c:unknown):c is ClueId=>typeof c==='string'&&Object.hasOwn(clues,c);
const isSuspect=(c:unknown):c is SuspectId=>c==='odessa'||c==='samuel'||c==='lucien';
export function restoreSave(value:unknown):GameState|null{
 if(!value||typeof value!=='object')return null;const s=value as Partial<GameState>;
 if(!Array.isArray(s.clues)||!s.clues.every(isClue)||!Array.isArray(s.inspected)||!s.inspected.every(id=>typeof id==='string'&&Object.hasOwn(objects,id)))return null;
 if(![s.studyOpen,s.spellKnown,s.studyEntered].every(v=>typeof v==='boolean')||!Array.isArray(s.calls)||!s.calls.every(isSuspect))return null;
 if(typeof s.wrongAnswers!=='number'||!Number.isInteger(s.wrongAnswers)||s.wrongAnswers<0||s.wrongAnswers>3)return null;
 if(s.ending!==null&&s.ending!=='released'&&s.ending!=='bound')return null;
 if(typeof s.playSeconds!=='number'||!Number.isFinite(s.playSeconds)||s.playSeconds<0)return null;
 const pos=s.position;if(!Array.isArray(pos)||pos.length!==2||!pos.every(n=>typeof n==='number'&&Number.isFinite(n))||typeof s.yaw!=='number'||!Number.isFinite(s.yaw))return null;
 return{...freshState(),...s,clues:[...new Set(s.clues)],inspected:[...new Set(s.inspected)],...(Array.isArray(s['testimony'])?{testimony:(s['testimony'] as unknown[]).filter((x):x is Testimony=>!!x&&typeof x==='object'&&typeof (x as Testimony).text==='string'&&['odessa','samuel','lucien'].includes((x as Testimony).who)).map(x=>({who:x.who,text:x.text.slice(0,400)})).slice(-12)}:{}),...(Array.isArray(s['opened'])?{opened:(s['opened'] as unknown[]).filter((d):d is string=>typeof d==='string'&&isDoorProp(d))}:{}),calls:[...new Set(s.calls)],discussed:Array.isArray(s['discussed'])?[...new Set((s['discussed'] as unknown[]).filter((d):d is string=>typeof d==='string'&&Object.hasOwn(objects,d)))]:[],notes:s.notes&&typeof s.notes==='object'?Object.fromEntries(Object.entries(s.notes).filter(([id,n])=>Object.hasOwn(objects,id)&&typeof n==='string').map(([id,n])=>[id,n.slice(0,200)])):{},position:[Math.max(-5.5,Math.min(5.5,pos[0])),Math.max(-4.5,Math.min(7.5,pos[1]))]} as GameState;
}

/** Props with doors the player opens and closes (E toggles; the first open also inspects). */
export const DOOR_PROPS=['icebox','wardrobe','cabinet','lockbox'] as const;
export const isDoorProp=(id:string)=>(DOOR_PROPS as readonly string[]).includes(id);
export const isOpen=(state:GameState,id:string)=>!!state.opened?.includes(id);
export function toggleOpen(state:GameState,id:string):GameState{const o=state.opened??[];return{...state,opened:o.includes(id)?o.filter(x=>x!==id):[...o,id]};}
export type InteractionAction={id:'inspect'|'ask'|'open'|'recite'|'phone';key:string;verb:string;enabled:boolean;reason?:string;hold?:boolean};
/** Actions offered by the interaction panel for the focused object. Pure so the rules stay testable. */
export function interactionActions(state:GameState,id:string):InteractionAction[]{
 const o=objects[id];if(!o)return[];const seen=state.inspected.includes(id);
 if(id==='study'&&!state.studyOpen)return[{id:'recite',key:'V',verb:'Hold to Recite the Counter-Verse',enabled:true},{id:'inspect',key:'E',verb:seen?'Look at the Seal Again':'Look at the Seal',enabled:true}];
 const list:InteractionAction[]=[isDoorProp(id)?{id:'open',key:'E',verb:isOpen(state,id)?'Close':'Open',enabled:true}:{id:o.action==='phone'?'phone':'inspect',key:'E',verb:o.action==='phone'?'Use the Telephone':seen?'Look Again':'Inspect',enabled:true}];
 if(id==='body'&&seen&&!state.clues.includes('bite'))list[0]={id:'inspect',key:'E',verb:'Look Closer',enabled:true};
 list.push({id:'ask',key:'V',verb:'Hold to Ask Elias About This',enabled:true});
 return list;
}
/** What Elias says when asked about an object, without inspecting it. */
export function askAbout(state:GameState,id:string):string{const o=objects[id];if(!o)return'Nothing there worth a dead man’s breath.';return state.inspected.includes(id)?o.followup:`The ${o.name.toLowerCase()}. I haven’t looked at it properly yet. Get closer, genius.`;}
/** Only these objects open the full dialogue/examine pop-up; everything else shows a one-line subtitle. */
export const FULL_DIALOGUE_OBJECTS=['lore','study','telephone','body','books','note','portrait','desk','board'] as const;
export function inspectPresentation(id:string,result:{lines:string[];modal?:string|undefined}):{kind:'dialogue'}|{kind:'subtitle';line:string}{
 if(result.modal||(FULL_DIALOGUE_OBJECTS as readonly string[]).includes(id)||result.lines.length>1)return{kind:'dialogue'};
 return{kind:'subtitle',line:result.lines[0]??''};
}

/** Marks an object as talked about with Elias (removes its NEW tag). */
export function markDiscussed(state:GameState,id:string|null):GameState{if(!id||!objects[id]||state.discussed?.includes(id))return state;return{...state,discussed:[...(state.discussed??[]),id]};}
/** Elias's memory of what was said about an object (replaces the previous memory, which the model already folded in). */
export function rememberObject(state:GameState,id:string|null,note:string|undefined):GameState{if(!id||!objects[id]||!note)return state;return markDiscussed({...state,notes:{...(state.notes??{}),[id]:note.slice(0,200)}},id);}
export const isNew=(state:GameState,id:string)=>!state.inspected.includes(id)&&!state.discussed?.includes(id);
/** The telltale left on an object you have dealt with: 'evidence' if inspecting it gave you a clue, 'inspected' for the rest, null if untouched. */
export type ObjectMark='evidence'|'inspected'|null;
export function objectMark(state:GameState,id:string):ObjectMark{if(!state.inspected.includes(id))return null;const c=objects[id]?.clue;return c&&state.clues.includes(c)?'evidence':'inspected';}
/** What the focus prompt says about an object you have already dealt with. */
export function focusStatus(state:GameState,id:string){return{inspected:state.inspected.includes(id),asked:!!state.discussed?.includes(id),evidence:objectMark(state,id)==='evidence'};}
/** Spoken accusation: which person a transcript names, or null if none or more than one. Speech-to-text spellings are accepted. */
const SUSPECT_WORDS: Record<SuspectId, RegExp> = {
  odessa: /\b(odessa|odesa|vane|vain|the witch|witch)\b/i,
  samuel: /\b(samuel|sam|sammy|ardent|the angel|angel|partner|the kid)\b/i,
  lucien: /\b(lucien|lucian|lark|the count|count|vampire)\b/i,
};
export function heardSuspect(transcript: string): SuspectId | null {
  const hits = (Object.keys(SUSPECT_WORDS) as SuspectId[]).filter(id => SUSPECT_WORDS[id].test(transcript));
  return hits.length === 1 ? hits[0]! : null;
}
/** Spoken confirmation of the heard name: true for yes, false for no, null if unclear. */
export function heardConfirmation(transcript: string): boolean | null {
  const t = transcript.toLowerCase();
  const no = /\b(no|nope|nah|wrong|cancel|not (him|her|them|that)|try again)\b/.test(t);
  const yes = /\b(yes|yeah|yep|yup|correct|confirm(ed)?|right|sure|do it|that'?s (them|him|her|it)|affirmative)\b/.test(t);
  return yes === no ? null : yes;
}
