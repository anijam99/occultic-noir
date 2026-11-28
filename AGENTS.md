<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Game architecture
- Stream Inworld speech through the same-origin TanStack HTTP endpoint, with secret reads inside its handler and browser playback isolated in a cancellable hook; this preserves the supported runtime and keeps credentials out of the game bundle.
- Keep all dialogue, clues and progression rules in `src/game/story.ts`, independent of React and Three.js, so story changes remain testable.
- Keep one persistent R3F Canvas on the client-only home route, with a single scene stepper and ref-based camera/input state, to avoid frame-driven React renders.
- Use shared procedural room/furniture bounds for scene placement and axis-separated player collision, so visible geometry and navigation agree.
- Save this single-player investigation in versioned localStorage; it does not require accounts or a hosted service.
- Dev-only `window.__game` exposes state, mode, inspect(id), advance(), ghost(held), teleport(x,z), lookAt(x,y,z), audio() and performance(); `?verify` reduces rendering cost and avoids pointer lock for sandbox checks; `[data-scene-ready]` marks the first drawn scene.
- Keep the counter-verse matching, evidence who/why rules, accusation and save validation in story.ts so each mechanic is independently testable. The story itself is documented in story.md and characters.md; keep them in step with story.ts and characters.ts.
- Apartment openings are listed once in `doorways` (world.ts) and rendered generically with headers/casings; world.test.ts flood-fills the walkable grid so layout edits can't strand a room.
- The armchair, bed, nightstand and side table are low-poly CC0 Kenney Furniture Kit GLBs in public/models, recoloured with Model's `tint` (by material name); the rotary phone is RotaryPhone in Scene.tsx. Remaining real-world furniture uses CC0 Poly Haven GLBs (textures downscaled to 256px, nearest filtering) via props/Model.tsx, each in its own Suspense; collision boxes stay in world.ts. Credits in src/game/props/CREDITS.md.
- The detective uses two baked GLB poses (record-cabinet lean and fallen body); apparition.ts derives stationary placement from shared furniture bounds and advances only the effects clock. The existing scene stepper animates cigar smoke and blood without React renders; dev-only __game.detective(seconds) reads or advances it for checks. Baked poses remove locomotion and skeleton overhead without changing investigation rules.
- Crane's voice is set server-side in inworldEndpoint.ts (primary + FALLBACK_VOICE_ID, both male); the client caches audio by voice+text in memory and IndexedDB and prefetches the next line, so scripted lines start instantly.
- All dialogue stays diegetic (dialogue.test.ts rejects key names); controls appear only as contextual KeyPrompt badges near the crosshair, which are never passed to speech.
- Performance: Scene is memoized; the stepper uses a cached named-object list (no per-frame scene.traverse), a 10 Hz raycast limited to 3.4 m, static shadows refreshed only after game changes, one shadow-casting light, and frameloop "demand" while a panel covers the scene.
- HUD/FUI: interaction actions per object come from `interactionActions`/`askAbout` in story.ts (tested); Game.tsx only renders them and reuses the 10 Hz focus check, so the HUD never re-renders per frame. One `KeyCap` component styles every key badge; presses flash via DOM class toggles, not React state.
- Text uses the `--fs-*` clamp() scale on `.game-shell` (labels ≥14px) multiplied by `--text-scale` (Text size setting); new UI text should use those tokens instead of fixed px.
- Mouse look: Scene's mousemove only accumulates filtered deltas (look.ts drops spikes, caps events, skips the first events after lock/focus); the stepper applies them once per frame with frame-rate independent smoothing. Pointer lock asks for unadjustedMovement and falls back to plain lock.
- Inspect presentation is decided by `inspectPresentation` in story.ts: only FULL_DIALOGUE_OBJECTS (and puzzle panels) open the dialogue pop-up; others add evidence and show a non-blocking one-line subtitle.
- Voice conversation: browser records push-to-talk audio (lib/micCapture.ts → 16 kHz WAV) and posts to /api/public/crane-talk (lib/craneTalkEndpoint.ts), which runs Inworld STT then Inworld's chat completions (model list with fallbacks) server-side with INWORLD_API_KEY. Each character's sheet lives in game/characters.ts (voice, phone number, greeting, what they know, secrets, rules); game/craneBrain.ts builds the prompt for whoever is listening (Elias the ghost, or Odessa/Samuel/Lark on the telephone) and guards replies so nobody recites the counter-verse, Elias never points at Samuel without proof, and Samuel only confesses once the player holds the knife plus the note or contract.
- Voice only: Crane is reached solely by push-to-talk recordings (no text path on client or server). A missing/blocked/silent mic shows the blocking "Microphone needed" MicCheck (`required`), never a typing fallback. The accusation is spoken: recordings sent with `purpose: 'accuse'` are transcribed only, and `heardSuspect`/`heardConfirmation` in story.ts match the name and the yes/no. `voiceOnly.test.ts` guards this.
- Telephone: the 'telephone' object opens the phone card (mode 'phone'); dialling sets mode 'call', and push-to-talk recordings go to /api/public/crane-talk with `character` set to the caller, each with its own history and Inworld voice. Ghost Sight and the combination lock were removed; the study opens when the player recites the counter-verse at the door (`purpose: 'spell'`, transcribed only, matched by `spellMatches`).
- Typing is a test aid only: every route still accepts typed `text` (useCraneVoice.sendText), but the T box, type bars and "Type instead" appear only with `?typing=1` (TYPING in Game.tsx). Players talk by voice. Objects have no visible highlight; the crosshair and name panel show focus.
- Speech-to-text order: Inworld STT → the browser's Web Speech API → free Whisper (tiny.en, transformers.js in a worker, src/lib/whisper/; ~40 MB model fetched from Hugging Face on first use, cached after). Any Inworld STT failure other than hearing silence (402 credits, no key, errors) skips Inworld for 5 minutes and pre-loads Whisper. Replies: Claude Haiku 5.5 when ANTHROPIC_API_KEY is set, then Inworld's models, then scripted replies; scripted replies read short follow-ups ("why him?") against the previous question (FOLLOWUPS in scriptedReplies.ts).
- No-Inworld fallback: while V is held the browser's Web Speech API runs beside the recorder; if Inworld STT fails or hears nothing, the browser transcript is sent as `text` (and for 5 minutes after a failure it is sent directly). If the LLM fails, crane-talk answers from game/scriptedReplies.ts (via scriptedAnswer in craneBrain.ts) with no error field; the client does the same when the request fails or returns a canned "line crackled" line. Samuel's scripted confession is two lines joined by \n, shown and spoken one after the other. `npm run voices` includes every scripted line.
- Study door: holding V anywhere in the living room within 3 m of the door (nearStudyDoor in world.ts) recites the verse, and any line to Elias that matches the verse there opens it.
- Object memory: GameState.notes maps object id → Elias's memory of what was said about it. Each request sends the notes and the object in view; craneBrain lists every object as "not asked yet" or its memory, asks Elias for `REPLY:`/`NOTE:` when an object is in view, and the endpoint returns the note, which the client stores with rememberObject.
- Technical Demo: title-screen button plays pitch.ts (58 s, in-engine camera path, a narrator voiced by Inworld TTS-2 explaining focus-in-prompt, character agents, the speech director, the interrogation meter (the real call panel via CallMeter.tsx) and caching; spoiler-free) in mode 'pitch'.
- Gameplay Trailer: the title-screen button above Technical Demo plays public/video/gameplay-trailer.mp4 (a 14 MB web encode of docs/video/gameplay-trailer.mp4) in mode 'video'; the title music fades out under it, and Esc, Back or the video ending returns to the title.
- Verdict: one chance (puzzles.maximumWrong = 1). accuse() needs the suspect, a motive (motives / heardMotive in story.ts) and two clues (who + why); a wrong verdict ends in Limbo, with rejection() as Elias's first line.
- Speech order: 1) memory/IndexedDB, 2) the repository (public/voice/<hash>.mp3, listed in manifest.json; generate with `INWORLD_API_KEY=... npm run voices` and commit), 3) /api/public/inworld-tts, which checks the shared edge cache (Cloudflare Cache API) before calling Inworld, swaps missing voices for a built-in one of the same gender, and retries once, 4) the browser's speechSynthesis with a per-character pitch/rate when Inworld is out of credits or unreachable (then Inworld is skipped for 5 minutes). Prefetch runs two at a time. Scripted lines live in game/voiceLines.ts; the file hash is shared via lib/voiceHash.ts.
- Cinematics (opening clip, demo pitch) run on runCinematic: lines are spoken in order and the clip's clock holds while a voice is still talking, so lines are never cut and picture stays in sync. Explore subtitles stay up until their line has finished speaking.
- Phone calls: callers' audio goes through the telephone-line filter in lib/audioEngine.ts (300–3200 Hz band, saturation, line crackle via setPhoneLine); pass `{ phone: true }` to speak().
- The standing Elias apparition uses ghostMaterial() in props/Detective.tsx (additive fresnel rim, upward shimmer bands, feet fading to the floor, flicker from ghostOpacity driven by the stepper). The fallen body keeps normal materials.
- Cinematic clock: runCinematic sets api.cinematicCap while a voice is talking; the scene clamps its elapsed time to it, so the camera holds on the current shot instead of flickering to the next one.
- The living-room window opening (x -3.35..-0.65) is closed by WindowCasing (jambs, head, reveal) from the wall through to the glass.
- Pre-generated voices: `npm run voices -- --max-seconds 300` generates in priority order (demo pitch, introduction, opening clip, phone greetings, then the rest) and stops at the audio budget, measured from the MP3 frames. Changing a line's text or voice gives it a new file name, so changed lines simply fall back to live Inworld until regenerated; stale files are deleted on the next run.
- Cinematics are first person only (no player figure). The opening clip wakes on the floor (openingVeil: dark, blur, a blink), rises in 1.5 s and ends exactly on START_POSE in trailer.ts, which new games start from. No cinematic shows or speaks the counter-verse (trailer.test.ts).
- Elias's ghost cigar is re-seated in code (Detective.tsx) because the baked Cigar node floated in front of the face; the ember follows the tip.
- Rain: the recorded loop plus a very soft procedural patter (RAIN_PATTER_GAIN) on the ambience bus.
- Callers: Lark does not know Elias is dead; Samuel pretends he is alive; only Odessa (who sensed it) is told the caller carries Elias's ghost.
- runCinematic also takes `holds` (caption/panel/shot/player-line times the clock may not cross while a voice is talking) and `onSpeaking` (key of the line being spoken); the pitch shows the speaking character's line until the voice finishes.
