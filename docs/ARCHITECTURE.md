# Occultic Noir: architecture

The short version is in the [README](../README.md#-how-it-works). This page has the full detail.

## System diagram

```mermaid
flowchart LR
  subgraph Browser["Browser (React + three.js)"]
    PTT["Hold V: push-to-talk<br/>micCapture.ts → 16 kHz WAV"]
    WSA["Web Speech API<br/>(browser transcript, fallback)"]
    CTX["Game state<br/>object in view, clues, calls, history"]
    TTSC["Voice cache<br/>memory → IndexedDB → public/voice/*.mp3"]
    UI["Subtitles, YOU line,<br/>debug view"]
  end
  subgraph Server["Server routes on Lovable (TanStack Start)"]
    TALK["/api/public/crane-talk<br/>craneTalkEndpoint.ts"]
    TTS["/api/public/inworld-tts<br/>inworldEndpoint.ts"]
    EDGE[("Shared edge cache<br/>(Cache API)")]
    SCRIPT["Scripted replies<br/>scriptedReplies.ts"]
  end
  subgraph Inworld["Inworld APIs (key on the server only)"]
    STT["STT<br/>inworld/inworld-stt-1"]
    LLM["Router /v1/chat/completions<br/>openai/gpt-4o-mini → mistral/mistral-small-latest"]
    VOICE["TTS-2 voice stream<br/>inworld-tts-2"]
  end
  PTT -->|audio + context| TALK
  WSA -.->|text when STT fails| TALK
  CTX --> TALK
  TALK --> STT
  TALK -->|character prompt| LLM
  LLM -.->|fails or no credits| SCRIPT
  TALK -->|reply| UI
  UI -->|line to speak| TTSC
  TTSC -->|miss| TTS
  TTS --> EDGE
  EDGE -->|miss| VOICE
```

A turn works like this. You hold **V** and speak. The browser records the clip and runs its own speech recognition alongside it. The game sends the recording together with what you are looking at and what you have found. The server transcribes it with Inworld, builds the prompt for whoever is listening, and asks the Inworld Router for a reply. The client then speaks that reply in the character's voice.

## Where Inworld is used

All Inworld calls are made from the server, with `INWORLD_API_KEY` read inside the route handlers (`src/routes/api/public/*.ts`). The key never reaches the browser.

| What | Endpoint | Model / voice | Code |
|---|---|---|---|
| Speech-to-text | `https://api.inworld.ai/stt/v1/transcribe` | `inworld/inworld-stt-1`, 16 kHz mono LINEAR16 | `src/lib/craneTalkEndpoint.ts` (`transcribe`) |
| Character replies | `https://api.inworld.ai/v1/chat/completions` (Router) | `openai/gpt-4o-mini`, then `mistral/mistral-small-latest` if the first fails; `max_tokens` 150 | `src/lib/craneTalkEndpoint.ts` (`complete`) |
| Voices | `https://api.inworld.ai/tts/v1/voice:stream` | `inworld-tts-2`: Elias **Conrad**, Odessa **Ashley**, Samuel **Dennis**, Lark **Alex**, pitch narrator **Hades**; **Edward** stands in if a voice errors | `src/lib/inworldEndpoint.ts`, `src/game/characters.ts` |
| Voice list | `https://api.inworld.ai/voices/v1/voices` | swaps a missing voice for one of the same gender | `src/lib/inworldEndpoint.ts` (`pickVoice`) |

The talk route also checks that each request comes from the game (origin and a custom header) and rate-limits each session.

## How the LLM is used

- **Character sheets become system prompts.** Each person has a sheet in `src/game/characters.ts`: personality, what they know, their secrets and lies, and rules they must follow. `characterBrief` in `src/game/craneBrain.ts` turns the sheet into the system prompt for whoever is listening: Elias the ghost, or Odessa, Samuel or Lark on the telephone. Each character keeps a separate short conversation history.
- **Per-turn context.** `buildMessages` adds the current room and objective, the evidence found, who has been phoned, and a list of every object with Elias's memory of it. If you are looking at something, it also adds that object's written facts and evidence text (`focusFacts`). When you ask about an object, Elias answers in a `REPLY:` / `NOTE:` format, and the note is kept as his memory of that object for later turns.
- **Knowledge gates.** Elias may only agree that Samuel is the killer when the player names him with proof of both who and why (`CONFIRMATION_ALLOWED`). Samuel only confesses once the player holds the knife plus the note or the contract (`CONFESSION_ALLOWED`). Both flags are computed in code from the clues found, not left to the model.
- **House style.** Period 1930s English, at most two short sentences and under 45 words. Characters never mention keys, buttons or games, and never invent evidence.
- **Guard rail.** `guardReply` checks every model reply. It trims to two sentences, removes talk of controls, stops anyone reciting the counter-verse, and blocks an unearned accusation or confession.
- **Scripted fallback.** If the LLM call fails (no credits, offline, rate limit), `src/game/scriptedReplies.ts` answers instead. It matches common questions ("help", "who are you", "how do I open the door", "who killed you") to intents and replies in character, under the same gates. The client does the same if the server can't be reached, so the game can be finished with no AI at all.

## How Lovable is used

- The game was built in [Lovable](https://lovable.dev) and is hosted there: https://pixel-perfect-replay-40349.lovable.app
- It is a TanStack Start app. Lovable runs its server routes (`src/routes/api/public/crane-talk.ts` and `inworld-tts.ts`) next to the static game. The build targets a Cloudflare-style worker through nitro, whose Cache API backs the shared voice cache.
- `INWORLD_API_KEY` is stored as a Lovable secret and read only on the server.
- The repository syncs both ways with Lovable through GitHub. Changes made in Lovable land on `main`, and commits pushed to `main` appear in Lovable's preview before publishing.

## Caching

Most lines in the game are fixed text (Elias's comments on objects, greetings, cinematics), and players ask a lot of the same questions. To avoid paying for the same audio twice, a line is played from the first place that has it:

1. **Memory**, then **IndexedDB** in the browser (`src/lib/inworldTts.ts`).
2. **Repository files.** `npm run voices` pre-generates every scripted line into `public/voice/<hash>.mp3` with a `manifest.json`, so these lines are served as static files and cost nothing at play time.
3. **Shared edge cache** on the server. The first player to hear a line stores it, and everyone after gets the cached copy (`src/lib/inworldEndpoint.ts`).
4. **Inworld TTS**, streamed as it is generated.

The lines for the object in view are prefetched before you press E, two at a time.

## Resilience and offline play

- **Speech-to-text.** While V is held, the browser's speech recognition runs beside the recorder. If Inworld STT fails or hears nothing, the browser's words are used, and for the next 5 minutes they are sent straight away.
- **Replies.** If the LLM is unavailable, the scripted replies answer (see above).
- **Voices.** After a 402, 429 or 5xx from Inworld TTS, the game stops calling it for 5 minutes. It plays repository files, or uses the browser's own voice for lines that have none. The cinematics show subtitles instead of using the browser voice.
- A test plays the whole game, from the opening to the good ending, with every server call failing (`src/game/offline.test.tsx`).

## Debug view (for judges)

Press **`** in play, turn on **Settings → Debug view (for judges)**, or open the game with `?debug=1`.

For every conversation turn it shows:

- where the transcript came from (Inworld STT or browser speech) and how long it took;
- the context that was sent: character, object in view and its facts, room, objective, story stage, clues, calls, and the CONFIRMATION/CONFESSION flags;
- which route answered: the Router with its model id, or the scripted fallback with the matched intent;
- where each spoken line's audio came from: repository file, cache, Inworld stream or browser voice;
- the raw request and response, with anything that looks like a key redacted.

The top of the panel counts Inworld calls this session, cache hits and misses and the average round trip, with an Inworld status light. The server only returns safe metadata (routes, model, timings, a short hash of the prompt), never keys or prompts.

---

## Tech stack

- React 19, TanStack Start and Router, Vite, TypeScript
- three.js with React Three Fiber and drei
- Web Audio API for the mixer, the telephone-line filter and synthesized effects
- Inworld STT, Router and TTS-2
- Vitest and Testing Library
- Hosted on Lovable

## Running locally

```sh
npm install        # or: bun install
npm run dev        # then open the address Vite prints
```

Set `INWORLD_API_KEY` in the server environment to use Inworld. Without it the game still runs, with the browser's speech recognition and the scripted replies standing in.

| Script | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build |
| `npm test` | Unit and integration tests (Vitest) |
| `npm run lint` | ESLint |
| `INWORLD_API_KEY=... npm run voices` | Pre-generate every scripted line into `public/voice/` (add `--max-seconds 300` to cap the audio) |

## Project structure

```
src/
  game/
    story.ts              every object, clue, rule and objective (pure, tested)
    characters.ts         character sheets: personality, knowledge, secrets, rules, voice
    craneBrain.ts         prompt builder, knowledge gates, reply guard
    scriptedReplies.ts    replies without an LLM
    Game.tsx              game modes, HUD, casebook, cinematics
    Scene.tsx             three.js apartment, camera, interaction
    pitch.ts, trailer.ts  demo pitch and opening clip (data and camera paths)
    voiceLines.ts         every fixed line, for `npm run voices`
    DebugPanel.tsx        judges' debug view
  hooks/useCraneVoice.ts  push-to-talk, browser speech fallback, scripted fallback
  lib/
    craneTalkEndpoint.ts  STT and LLM route
    inworldEndpoint.ts    TTS route and edge cache
    inworldTts.ts         voice playback and caches in the browser
    debugLog.ts           debug store and redaction
  routes/api/public/      server routes
public/voice/             pre-generated voice files
story.md, characters.md   the story and the cast, in prose
```
