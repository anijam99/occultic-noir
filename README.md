<p align="center"><img src="docs/cover@2x.png" width="1280" alt="Occultic Noir: a 1936 occult murder mystery where every character talks back. The ghost of Elias Crane: 'Find out before dawn… or I'm lost forever.' Voices and AI by Inworld, built with Lovable."></p>

<h2 align="center">🕯️ A 1936 occult murder mystery where every character talks back.</h2>

<p align="center">
New York, 1936. Detective Elias Crane was murdered in his own sealed study, and his ghost will not leave you alone.<br>Question him, phone a witch, an angel and a vampire, and name his killer before dawn. They all talk back.
</p>

<p align="center">
<a href="https://pixel-perfect-replay-40349.lovable.app"><b>▶️ Play it</b></a> &nbsp;·&nbsp;
<a href="#-how-it-works"><b>🧠 How it works</b></a> (also in-game: <i>▶ Technical Demo</i>) &nbsp;·&nbsp;
<a href="docs/ARCHITECTURE.md"><b>📐 Architecture</b></a>
</p>

<p align="center"><sub>AI Voice Hackathon · Inworld track · November 2026 · best in Chrome or Edge, with a microphone</sub></p>

---

## 🕵️ An interrogation game first

The voice is how you play, and the game is detective work. Every suspect has a secret, and how much they tell you depends on how stressed they are and how far they trust you. Press them and the stress rises. Read them a detail from a piece of evidence you found in the flat and they slip, contradict their alibi, or give part of it up. There are no preset prompts to click through: you hold the microphone key and ask whatever you want, in your own words, until the alibi cracks.

The same loop could train real investigators. A police academy could use it as a cross-examination simulator, where a recruit questions a witness who lies under pressure and has to back each challenge with evidence, then sees in the debug view exactly what the witness was told and why they answered the way they did.

## 🎬 See it

<table>
<tr>
<td width="50%"><img src="docs/clips/talk.gif" alt="The player asks 'Who left this card?' and Elias answers"><br><b>👻 A ghost who answers back</b></td>
<td width="50%"><img src="docs/clips/phone.gif" alt="A phone call to one of the suspects, the Witch, who answers in her own voice"><br><b>☎️ Phone the suspects</b></td>
</tr>
<tr>
<td width="50%"><img src="docs/clips/evidence.gif" alt="A new clue lights up on the evidence tracker, then the casebook opens"><br><b>🔎 Clues fill the casebook</b></td>
<td width="50%"><img src="docs/clips/debug.gif" alt="The debug view tracing one conversation turn"><br><b>🧪 Every turn, traced</b></td>
</tr>
</table>

## ✨ Features

| | Feature | What it does |
|---|---|---|
| 👻 | A ghost who stays with you | Elias, the murdered detective, answers in character, remembers what you asked, and fades as dawn gets closer. |
| ☎️ | Three suspects | A witch, a vampire and an angel, each with a voice, a temper and secrets. Ask the operator to put you through. |
| 🗣️ | No dialogue menus | You ask your own questions. They hear what you're looking at, and how you say it: shout at Odessa and she hangs up. |
| 🌡️ | Interrogation meter | On every call you see the suspect's stress and trust, their mood, the evidence you just put to them, and which Inworld pieces answered. |
| 🎬 | Speech director | Before a live reply is spoken, the game adds Inworld TTS-2 steering tags and pauses to suit the character and their stress: Samuel sighs and trembles when cornered, Lark laughs at his own jokes. The words never change. |
| 📼 | Testimony | What the suspects tell you is kept in the casebook, in their own voices. |
| 🪄 | Words that matter | The sealed study opens only if you find the right words and say them. |
| ⚖️ | The showdown | Name the killer to their face. When they say "Prove it", name one piece of evidence. One verdict. |

## 🧠 How it works

```mermaid
flowchart LR
  A["🎙️ You speak"] --> B["👂 Inworld STT"]
  B --> C["🧠 LLM via Inworld Router<br/>+ game context"]
  C --> D["🗣️ Inworld TTS-2"]
  D --> E["🔊 Character replies"]
```

| Tech | Used for | Where in code |
|---|---|---|
| 👂 **Inworld STT** | Your words → text | `src/lib/craneTalkEndpoint.ts` |
| 🧠 **Inworld Router** | Character replies (`openai/gpt-4o-mini`, falls back to `mistral-small`) | `src/game/craneBrain.ts` |
| 🗣️ **Inworld TTS-2** | Four character voices + narrator | `src/lib/inworldEndpoint.ts` |
| 🎨 **Inworld Voice Design** | Elias Crane's voice was created with Voice Design | `src/game/characters.ts` |
| 💜 **Lovable** | Built, hosted, server routes, secrets | `src/routes/api/public/` |

Measured live on 28 November 2026 (six spoken questions through the game's own server routes, medians):

| Step | Time |
|---|---|
| 👂 Inworld STT | 1.3 s |
| 🧠 LLM via Inworld Router (`gpt-4o-mini`) | 1.25 s |
| 🗣️ Inworld TTS-2, first audio | 0.34 s (whole line 0.77 s) |
| ♻️ Same question again, same game state | about 1 ms (reply cache) |

<details>
<summary><b>What the LLM is told each turn</b></summary>

| Input | Example |
|---|---|
| Character sheet | Personality, knowledge, secrets, rules (`src/game/characters.ts`) |
| Object in view | Its facts and evidence text |
| Progress | Room, objective, clues found, people phoned |
| Memory | Last few turns + Elias's note on each object |
| Gates | `CONFIRMATION_ALLOWED`, `CONFESSION_ALLOWED`, set in code |
| Style | 1936 English, two short sentences, no spoilers |

</details>

## 🗂️ Caching & resilience

| Layer | Fallback |
|---|---|
| 🎤 Inworld STT | Browser speech recognition |
| 🧠 Inworld Router | `mistral-small`, then scripted replies |
| 🗣️ Voice lines | Memory → IndexedDB → repo files → edge cache → Inworld → browser voice |
| 🌐 Server down | The browser answers from the script |

The whole game can be finished with Inworld offline. A test plays it end to end.

## 🧪 Debug view (for judges)

Press <kbd>`</kbd>, or turn it on in **Settings**, or add `?debug=1`.

<p align="center"><img src="docs/debug-view.png" width="900" alt="The debug view next to play: speech-to-text, context sent, route, voice source"></p>

Speech-to-text source, context sent, model or script intent, voice source, timings and raw JSON. Keys are redacted.

## 🎮 Controls

| Key | Action |
|---|---|
| <kbd>V</kbd> (hold) | Talk |
| <kbd>E</kbd> | Inspect |
| <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> | Move (<kbd>Shift</kbd> to run) |
| Mouse | Look (click to capture) |
| <kbd>Tab</kbd> | Casebook |
| <kbd>N</kbd> | Name the killer (also the gold button, top right) |
| <kbd>Esc</kbd> | Pause / skip intro |
| <kbd>`</kbd> | Debug view |

<p align="center"><img src="docs/gameplay.png" width="900" alt="In play: the YOU line, Elias's answer and the evidence tracker"></p>

## 🛠️ Run locally

1. `npm install`
2. Set `INWORLD_API_KEY` on the server (optional: it runs without it).
3. `npm run dev`
4. `npm test` to run the tests.
5. `INWORLD_API_KEY=... npm run voices` to pre-record every fixed line.

<details>
<summary><b>Project structure</b></summary>

```
src/game/story.ts           objects, clues, rules (pure, tested)
src/game/characters.ts      character sheets
src/game/craneBrain.ts      prompts, gates, reply guard
src/game/scriptedReplies.ts answers without an LLM
src/game/Game.tsx           modes, HUD, casebook
src/game/Scene.tsx          three.js apartment
src/hooks/useCraneVoice.ts  push-to-talk + fallbacks
src/lib/                    server routes logic, voice playback, debug log
public/voice/               pre-recorded lines
```

More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

</details>

## 🗺️ Roadmap

- [x] Voice conversations with four characters
- [x] Spoken spell, spoken verdict
- [x] Offline play with scripted fallback
- [x] Judges' debug view
- [ ] 🎭 Director agent that sets the mood (moody or comedic)
- [x] ♻️ Reply cache: the same question in the same game state costs no LLM call (per server instance)
- [ ] ♻️ Share that cache across instances through the edge cache

## 🙏 Credits

| | |
|---|---|
| 👥 Team | [**Ghernie**](https://www.linkedin.com/in/ghernie/) and [**Jamie**](https://www.linkedin.com/in/huy-minh-tran/) |
| 🗣️ Voices & AI | Inworld: STT, Router, TTS-2, and Voice Design for Elias Crane's voice |
| 💜 Built with | Lovable |
| 🎷 Music | “Night on the Docks – Sax”, Kevin MacLeod (incompetech.com), CC BY 4.0 |
| 🌧️ Ambience | alxl and Musheran (OpenGameArt), CC0 |
| 🔊 Sound | Kenney audio packs, CC0 |
| 🪑 Models | Kenney Furniture Kit, Poly Haven, Grab3D “Businessman” (all CC0) |

Full list with links: [`src/game/props/CREDITS.md`](src/game/props/CREDITS.md). The cover is an HTML page in [`docs/banner/`](docs/banner/index.html).
