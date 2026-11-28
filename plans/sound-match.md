# Listen & Match — implementation plan

Source of truth: `docs/Hiragana Buddy - Sound Matching Mini Game.docx` (Nov 25, 2026 draft).
Branch: `sound-match`, cut from `main` at 2bc8ff7 (ui-polish merged, PR #8).
Status: decisions settled 2026-11-25 (see below). Milestones 1–5 and the 3a audio add-on are done. The final-audio tooling (the doc's milestone 6) is ready and waits on the recording session. This branch's milestone 6 (tests and checks) is done too. Next: device checks and playtests.

### Milestone 6 notes: tests and checks (2026-11-27)

Listen & Match against CLAUDE.md's acceptance checks:

- **First-load budget**: `npm run check:budget` (in CI after the build) totals the gzipped JS and
  CSS that `dist/index.html` loads up front: 43.2 KB of 150 KB.
- **Airplane mode**: new Playwright project `built` (`e2e/built.spec.ts`) builds, serves with
  `vite preview`, and checks the service worker. After one online visit all 72 kana-voice clips
  are cached; offline, a full game plays to 3 stars with no failed request, and the result is
  saved. It found a real gap, now fixed: the Japanese praise clips (the end-of-game cheer) were
  only cached after playing once online. The app now fetches them while idle on first visit.
- **No outside requests** over a whole visit (home → path → intro → preview → game → results →
  path).
- **Touch**: two fingers at once → the first wins and the other tile is untouched; a palm on a
  wrong tile plus a fingertip on the right one → only the fingertip counts. (Wrong taps, the tap
  lock and a lone palm were already covered.)
- **40 fps at 4× CPU throttling** (`PERF=1 npx playwright test --project built`, opt-in since
  it's timing): about 60 fps average, worst 1 s window 50 fps, game frames ≤ 33 ms. Two hitches
  found and fixed: decoding the dance sprite sheet when results open (now decoded off-thread
  from a Blob during the game, `preloadDance`), and creating the AudioContext on the first tap
  of the session (~190 ms; now made while the app is idle after loading, `primeAudio`). The
  remaining long frame (~150 ms) is that idle creation on the home screen right after load.
- Still manual: real devices (iPad Safari, an iPhone, Android Chrome) for audio latency and
  first-sound on iOS, and the playtests.

### Final audio, the code side (the doc's milestone 6; done 2026-11-27, before this branch's milestone 6)

- `docs/RECORDING.md`: the session guide. It covers permission and credit, the room and mic, what
  the speaker says (71 kana in order, 3 takes each, the "watch for" list, the two intro lines
  JA and EN), how to cut and name takes (`audio-src/recorded/<file>-<take>.wav`, picks in
  `takes.json`), and the import and sign-off steps.
- `node scripts/gen-kana-audio.ts --source recorded --voice "<credit>"` runs the takes through
  the same trim, loudness and MP3 steps and writes the same file names, with `interim: false`.
  ぢ, づ and を fall back to the じ, ず and お takes. A missing take stops the import before
  anything changes (`--allow-missing` keeps the current clip). `--out` writes elsewhere.
  Dry-run with stand-in takes: refusal, take picks, twin fallback, both lines and the manifest
  all checked. Stand-ins deleted afterwards.
- App: lines recorded in the kana voice (now including the English intro) win over older clips.
  The About credit follows the manifest's `voice`: VOICEVOX gets its required credit with links;
  a recorded voice shows as given, without links.
- Waiting on Liz: who records and when, written permission, the credit wording, and a native
  speaker's check of the Japanese intro.

### Milestone 5 notes (2026-11-26)

- Grown-ups (Settings, shown while "Try Listen & Match" is on): **Unlock whole path**
  (`unlockPath`), **Sounds mixed up most** (`topMixUps`, pairs counted at least twice) and
  **Reset set progress** (with a confirm prompt; clears this profile's results and mix-ups).
- Home: the Listen & Match button shows just its ear and name, like the other game cards (its corner stone and stars came off, Nov 2026).
- Spoken intro on the very first game, before the preview: "Listen, then tap the one you hear!"
  in the device's English voice. `matchIntroDone` is set once it has played. (A Japanese line,
  "よく きいてね。きこえた もじを タッチしてね！", played first until Nov 2026; playtesters found it
  confusing, so it and its clip were cut.)
- Pebble garden: raked-sand rings and loose pebbles (CSS gradients, no images) behind the path,
  and more faintly behind the game.
- Reduced motion: the flights and hops are already skipped; pebbles, opening stones, landing
  stars, the mascot and the results now fade in instead of moving.
- Rising chimes, mute → crossed speaker, and the SFX bus were already in from milestones 1–2.

### Milestone 4 notes (2026-11-26)

- `src/screens/path.ts` + `src/match/path.css`: the home button opens the set path. Six stones
  (class 1–2, auto 3–6) wander left and right with little pebbles between them. Each shows
  its set's first kana and three star slots. Closed stones are plain and disabled. The current
  stone bobs, with the mascot standing on it, and one tap starts the game.
- Rules in `progress.ts`: `pathState` (first stone always open; the next opens at 3 stars, or
  all open with the `unlockPath` setting, whose toggle comes in milestone 5) and `currentStone`.
  Unit-tested.
- The My word row shows the 3 most recently practised saved words (kind `word`) as stones with
  up to 3 of their kana, always open.
- Results → "Go on" → path with `{ setId, before }`: the path draws the old best first, then new
  stars fly down onto the stone, a stone that just opened flips open, and the mascot hops
  across. Reduced motion skips the flights and hops. `data-ready` marks the end (for tests).
- Tile preview: a set's first game (no saved result yet) brings the tiles in one at a time,
  each saying its sound. Taps and the speaker are locked until the preview ends.
- The home screen doesn't show Listen & Match stars yet (the doc mentions it). Left for
  milestone 5.

### Milestone 3a: interim kana audio with VOICEVOX 四国めたん (2026-11-26)

- `scripts/gen-kana-audio.ts` (`npm run audio:kana`) writes 71 clips to `public/audio/kana/`
  plus `manifest.json`. The engine and ffmpeg live in `.voicegen/`, raw WAVs in `audio-src/`
  (both git-ignored). Setup is in `scripts/voice/README.md`.
- Parameters moved off the brief's starting values (since put back, see "Found" below): speed 0.9 → 0.75 (clips were 120–360 ms),
  pre/post 0.05 → 0.15 s (0.05 clipped eight endings). Asking in katakana fixed
  は = "wa" and へ = "e".
- Single kana play the new clips everywhere (`sayKana`, preload, review page). A sounded-out
  word uses them only when every mora has one, otherwise it stays on Kokoro, so a word never
  switches voice partway. Whole-word clips, small-kana names and Japanese praise stay
  on Kokoro; English lines stay on the device's speech voice.
- Precached by the service worker (71 MP3s, about 296 KB). Credit "VOICEVOX:四国めたん" with
  links is on the About screen (`data-testid="kana-voice-credit"`) and in `data/ATTRIBUTION.md`.
- Review page: `/tools/audio-review.html` on the dev server (also `/#audio-review`).
- Liz's listen (2026-11-26): clearer and easier to tell apart than Kokoro, but "weirdly
  breathy". **Pinned**, cause unknown. Ruled out: vowel devoicing (the engine's queries show no
  devoiced vowels). Suspects to A/B later: the slower speed (0.75 stretches the synthesis,
  and its noise with it), the voice's own breathy end to a lone utterance, and 64 kbps MP3
  on noisy sounds.
- **Found (2026-11-28):** the slow speed. Liz: あいうえお sounded like "ha hi hu he ho", and
  the k of か and t of た went weak, next to a site using the same voice. Slowed down, the
  engine breathes into the quiet before a lone kana: the old あ had about 8 dB more hiss
  in its first 60 ms than in the vowel, and い and え took 135–150 ms to reach full voice.
  At the engine's own speed (1.0) and lead-in (0.1 s) the extra hiss is gone and the
  vowels reach full voice in 10–35 ms. Lengthening only the vowel brought the slow
  breathy start back, so the clips are simply shorter now (100–280 ms). Words stay at
  0.85: Liz finds them easy to tell apart. Lengthening は's h to set it further from あ
  didn't measurably help; left for Liz's ear.
- **Then (same day): the style.** Liz: better, but still far from japanese50sounds.com,
  which credits the same voice. A screen recording she made of that site (its audio was
  not downloaded) put its voice at about 220-250 Hz, with the same pitch per kana as
  四国めたん ツンツン (ひ 245/251, ほ 253/246, へ 242/240), and as clear: cepstral peak
  prominence 20-24 dB, where ノーマル said alone is about 14 at any pitch or speed
  (breathy, hissy) and ツンツン is 22-26. The kana are now ツンツン at 0.85 speed:
  vowels still start clean, the h of はひふへほ is a real h, and the clips run nearer the
  site's length. Look & Write's words followed in ツンツン, and its one-kana words
  (め, て, き, か, は) now play the kana clip, so every single kana sounds the same
  everywhere (Liz). The recording still shows
  15-20 dB less above 4 kHz than ours; it had an echo Liz doesn't hear live, so the
  recording path may have dulled it. Liz compared a softened-highs version by ear and
  chose plain ツンツン (Nov 28).
- Sounded-out words in the kana voice now play each clip whole with `MORA_GAP_S` (60 ms) of
  extra quiet between them, about 120 ms in all. Kokoro's 50 ms crossfade ran the short new
  clips together. Kokoro words keep the crossfade.
- Still out of spec: sound length. Clips run 210–455 ms against the doc's 0.4–0.8 s. Short
  CV syllables (た, る, ぶ) are short by nature; slowing further mostly stretches vowels toward
  long-vowel sounds. Liz to judge by ear.

### Milestone 3 notes (2026-11-26)

- `sets.ts`: `PATH_SETS` = class 1–2, then `AUTO_SETS` 3–6, kept as fixed data exactly as
  drafted below and pinned by tests (every basic kana except を is covered). `wordSet(word)`
  builds a My word set, keeps the word's hard pairs, and pads with random filler that never
  clashes. Its id is `word:<kana>`, and the padding is new each game.
- `progress.ts` (pure, tested): `MatchResult` rows (capped at 2000, never dropping a set's
  best), per-kana `mixedUpWith` counts, `topMixUps` for the grown-ups view, and backup
  merges that are safe to repeat.
- `store.ts`: `matchResults` and `kanaProgress` keys beside `items`. `recordMatch` runs when
  results show; an unfinished game isn't saved. Every row has `profileId` `p1`. Backups are
  `version: 2` and still read version 1 files.
- `nav.match(id)` takes a path stone id or `word:…`. No UI reaches word sets until milestone 4.
- The speaker button now uses the entry page's Hear it button style (`.shelf-play.hear-play`).

### Milestone 2 notes (2026-11-26)

- Playable on class set 1. Turn on Settings → "Try Listen & Match" (grown-ups gate) and a
  green Listen & Match button appears on home. The launch gate came forward from
  milestone 5 so the prototype can be tried on devices after deploy; the mute → crossed
  speaker → sound back on behaviour came with it.
- `src/match/` has `config.ts`, `sets.ts` (class sets 1–2 and the rule checker),
  `scoring.ts`, `game.ts` (the state machine) and `match.css`. The screen is
  `src/screens/match.ts`.
- Tile taps land on release over the same tile. The first touch wins, and a palm-sized
  contact is ignored (`isPalmContact`, shared with the writing stage).
- Found tiles fly to the tray (the Web Animations API, about 0.56 s) and become pebbles with
  the kana on them. Finds climb a C-major octave (`stepChime`), ending on C.
- Results: the tray slides into the centre, the octopus dances, a praise line plays, stars
  fill one by one, then Play again / Go on. A tap skips ahead. "Go on" goes home until the
  path exists (milestone 4).
- Not yet: saving results, the tile preview, the path, the spoken intro.
- Tests: `src/match/game.test.ts` (14) and `e2e/match.spec.ts` (7 × phone/tablet).

### Milestone 1 notes (2026-11-25)

- `ui/audio.ts`: every voice line returns a promise that resolves when it has been heard,
  interrupted or dropped (it never rejects, so the game's input lock can't stick). Added
  `preloadKana`, `kanaClipFile`/`kanaClipBuffer`, `onVoiceTrouble`, and an SFX bus
  (`SFX_LEVEL`, now 1: TTS clips peak at about −1.5 dBFS, well above the chimes).
- Homophones `を→お`, `ぢ→じ`, `づ→ず` play their twin's clip (`SOUNDS_LIKE` in
  `audio-lines.ts`), in both games.
- Review page: `npm run dev`, open `/#audio-review`. Dev build only (checked: not in `dist`).
- Automated audit of the current Kokoro `jf_alpha` clips: all 71 present; sound lengths
  260–655 ms (median 385), so 42 fall under the spec's 0.4 s. That's expected of TTS, and the
  slower recorded voice should fix it. は and わ peak at −1.0 dBFS (right at the limit).
  Loudness is even (within ±3 dB). Silence at each end is 70–100 ms, more than the
  30 ms spec but not flagged. Listening checks (ふ, ら行, し/ち/つ, ん, う) are Liz's
  to do on the page.

## How the doc maps onto this codebase

The doc names modules as `.js` files and a new `AudioBank`. The app is TypeScript and
already has most of the plumbing, so the plan reuses it:

| Doc module | Here | Notes |
| --- | --- | --- |
| `audio/AudioBank.js` | extend `src/ui/audio.ts` | Already decodes clips into Web Audio buffers from `public/audio/manifest.json`, unlocks on first tap, and has `chime(step)`, `boop()`, `pop()`. Add: `sayKana` returning a promise that resolves when the clip ends (for the input lock), `preloadKana(list)`, a "playback failed" signal for the "sound on?" hint, and SFX gain below the voice. No second audio module. |
| `match/sets.ts` | `src/match/sets.ts` | Curated sets, My word builder, validators. Pure, unit-tested. |
| `match/MatchGame.js` | `src/match/game.ts` | DOM-free state machine (`preview → prompt → await → found/wrong → … → done`). Scripted-tap tests. |
| `match/scoring.js`, `progress.js` | `src/match/scoring.ts`, `src/match/progress.ts` | Pure; thresholds and rules in one `src/match/config.ts`. |
| `SetPath.js`, `MatchScreen.js`, `ResultsScreen.js` | `src/screens/path.ts`, `src/screens/match.ts`, `src/screens/match-done.ts` | Same pattern as other screens: a function returning `Screen`, registered in `app.ts` `nav`. |
| tiles from stroke data | `kanaSvg` in `src/ui/dom.ts` | Already renders a kana from `kana-strokes.json`. Tiles are plain `<button>`s (doc's call). |
| IndexedDB stores | `src/store.ts` | The app keeps one idb-keyval store with whole-array keys (`settings`, `items`). Add `matchResults` and `kanaProgress` keys the same way; backup bumps to `version: 2` and still reads version 1. |
| parent gate | `holdButton` + `src/screens/parent.ts` | Add "Reset set progress", "Unlock whole path", and "Sounds mixed up most". |
| audio review page | `#audio-review` route, dev build only | Behind `import.meta.env.DEV`, so it never ships. Exports a CSV/JSON review sheet. |

Rules carried over from `CLAUDE.md`: never discouraging, nothing leaves the device,
touch first with palm rules, at least 40 fps, no new runtime dependencies, and the first load
stays under 150 KB gzipped.

## Milestones on this branch

Each one ends green (`npm test`, `npm run build`, Playwright) and is a commit point.

1. **Audio foundation**: audio.ts additions above, the dev review page, and the audit of the
   current Kokoro `jf_alpha` clips against the doc's checklist. Found already: `を` has its
   own clip, not the `お` clip; alias it. The current TTS stays as the interim voice.
2. **Playable prototype**: class set 1 hard-coded; board (2×4 portrait / 4×2 landscape,
   tiles ≥ 80 pt), mascot speaker button, input lock while voice plays, wiggle and boop
   on a wrong tap, glow after the 3rd wrong tap, gaps stay, pebble tray, auto-advance
   about 2 s, results count-up. Unit tests for game, scoring.
3. **Sets and saving**: class sets 1–2, auto-filled sets, My word set builder, the
   `matchResults` and `kanaProgress` keys, and backup/restore.
4. **Progress and rewards**: set path with stones, stars, mascot and unlocks, the auto-filled
   stones, the My word row; stars flying from the results to the path; tile preview on a
   set's first game.
5. **Polish**: pebble-garden styling, rising chimes, spoken intro (JA then EN, new
   `LINES` entries rendered through `scripts/voice`), grown-ups settings (reset, unlock
   whole path, "Try Listen & Match" gate, mixed-up sounds), reduced motion, mute → crossed
   speaker on the home button.
6. **Tests and checks**: Playwright for a full game (all first-tap → 3 stars; all wrong →
   1 star, never stuck), the tap lock, palm rejection on tiles, and the bundle-size check.

Out of this branch (the doc's milestones 6–7): the native-speaker recording session and
playtests. The code makes them a drop-in: new clips replace `public/audio/ja/*` through
the manifest.

## Decisions (grilling with Liz, 2026-11-25)

These override the design doc where they differ. Mirrored in `docs/LISTEN-MATCH.md`.

| Topic | Decision |
| --- | --- |
| Set path and mascot | **In.** Stepping stones, stars on each stone, mascot on the current set. |
| Practice round (first visit, 2 tiles, hand demo) | **Out.** |
| Tile sound preview on a set's first game | **In.** It's the first-timer's warm-up. The spoken intro (JA then EN) still plays on the very first game. |
| Gold/plain pebbles | **Out.** Every found tile becomes the same pebble. After the cheer, 1–3 stars fill in with the rising chime. Stars still count first-tap hits. |
| Ear badges on the kana chart | **Out.** |
| Per-kana tap log | **Kept**, for the grown-ups view's "sounds mixed up most" list (on-device only). |
| Glow after the 3rd wrong tap; tiles drawn from stroke data | In (not separately questioned; part of the decided wrong-tap flow and the doc's tile rules). |
| Profiles | Every match record carries `profileId`; v1 uses the existing single built-in profile `p1`. No profile picker. |
| Dakuten sets | **Deferred** until curated. |
| Path after class sets 1–2 | **Auto-filled** stones from the remaining basic kana (below), until class sets 3+ are curated. |
| My word row | The **3 most recently practised** saved words, one stone each. Stars for older words are kept. |
| Hard pairs (never used as filler) | し/ち, す/つ, る/ろ, ぬ/む, ね/れ. In `config.ts`. |
| Homophones (never in one set) | じ/ぢ, ず/づ, お/を. |
| Launch gate | The home button is hidden behind a grown-ups switch ("Try Listen & Match") until the native-speaker clips pass review; then it's on by default. |
| Delivery | One PR per milestone, merged to `main` (deploys to Pages). |
| Docs | `docs/LISTEN-MATCH.md` (markdown copy plus these decisions), both `.docx` files and this plan are committed. |

### Auto-filled path sets (draft, for Liz to check)

After sets 1–2, 29 basic kana are left (を is dropped as a homophone of お). They are chunked
in gojūon order, with no hard pair inside any set, and the last set is padded from set 1–2 kana:

| Stone | Kana |
| --- | --- |
| 3 | い え お け す せ そ ち |
| 4 | な に ぬ ね の ひ ふ へ |
| 5 | ほ む も や ゆ よ ら る |
| 6 | り れ ろ わ ん + あ か さ |

They're computed by `sets.ts` and pinned by a unit test, so the stones never change under a
child's saved stars. Replace them with curated class sets 3+ when they arrive. Set ids stay
stable (`class-3`… vs `auto-3`…), so stars on auto stones aren't carried over to curated ones.

## Still open (not blocking milestone 1)

- Who records, and when (the doc's open question).
- Class sets 3+ and dakuten sets: curated contents.
