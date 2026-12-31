# Look & Write (Vocabulary Spelling): build plan

Design: `docs/VOCAB-SPELLING-DESIGN.md`. Branch: `vocab-spelling`, from
`sound-match` (it reuses Listen & Match code that isn't on main yet).

## Decisions (Liz, 2026-11-27)

| Question | Answer |
| --- | --- |
| Branch | New branch `vocab-spelling` from `sound-match` |
| Where Liz first plays 1A | Pushed to the branch's own preview (vocab-spelling.hiraganabuddy.pages.dev) |
| Pictures | Liz is sending sprite sheets for 1A, 1B, 2A, 2B plus a chopsticks sprite; until then, plain placeholders named by word id |
| Preview of a new stage's words | No preview |
| Name, icon | "Look & Write" (with &, like Listen & Match), icon: the eye picture (め) from stage 1A (Nov 27). In `vocab/config.ts` |
| Collected-words shelf | Open (later version) |

## What is reused, what changes in shared code

| Piece | Where | Plan |
| --- | --- | --- |
| Stars from a count of 8 | `match/scoring.ts`, `match/config.ts` | Shared as is (7 → 3, 5 → 2) |
| Unlock rule, current stone | `match/progress.ts` `pathState`, `currentStone` | Shared as is |
| Results (tray to centre, cheer, stars count up, play again / go on) | inside `screens/match.ts` | Move into a shared module both games call |
| Path screen | `screens/path.ts` (tied to Listen & Match sets) | Make it take a list of stages, a stone face, best stars and a start route |
| Pebble tray | `match.css` | Add a gold pebble (Listen & Match keeps plain ones, as decided 2026-11-25) |
| Kana sounds | `ui/audio.ts` `sayKana` | Shared as is |
| Word clips | `ui/audio.ts` | New: `sayVocab`, `preloadVocab`, `vocabClipBuffer` reading `audio/words/manifest.json` |
| Palm rules | `ui/pen.ts` `isPalmContact` | Shared as is |
| Drag | none yet | New in the vocab screen |

## Word clips (milestone 1)

`node scripts/gen-kana-audio.ts --words` (add `--fresh` to rebuild, `--only
hashi,ame` for a few). Speed 0.85 (kana clips use 0.75), otherwise the kana
processing. Accents use VOICEVOX's numbering: 1 = high then low; the number of
kana = low then high. After setting an accent the script asks the engine for
the mora pitch again (`/mora_data`): without that, the accent number alone
changes nothing.

Pitch set by hand: the five in the spec (はし ×2, あめ, かき, した), plus six
the engine got backwards for standard Tokyo pitch: かみ (it said "god"), みみ,
あし, うた, みて, かた. Unsure, for the native speaker: くま, こま, しか, とまと
(the engine's own pitch).

## Milestones

1. Word data, validator, word clips, review page.
2. Stage 1A playable: state machine and tests first, then tap placement, the
   finish sequence and results. Push to the branch preview for Liz to play
   on a tablet.
3. Drag, hint, はし, all four stages, `vocabResults` in backup and restore.
4. Path, unlocks, parent switch, home button (2 × 2), first-visit practice word.
5. Polish: star spray, sound effects, reduced motion.

## Milestone notes

- 2 (Nov 27): stage 1A playable; Liz tested on iPad, works. Results moved to
  `match/results.ts` for both games.
- Stars everywhere show only what was earned, never empty outlines (playtest,
  Nov 27; in CLAUDE.md). Stones on the path will show earned stars only.
- 3 (Nov 27): `vocabResults` store (backup version 3, merged on restore).
  The result helpers in `match/progress.ts` are now generic over the stone
  field (setId / stageId), so both games share them. はし plays bridge, then
  chopsticks, lighting each picture, at the prompt, on replays and at the
  finish. All four stages play (unit test per stage; e2e plays 2B). Until the
  path lands, tests open a stage through `window.hbNav` (only when
  `navigator.webdriver`).
- 4 (Nov 27): the stone path is shared (`screens/stone-path.ts`); Listen &
  Match passes its kana faces and My word row, Look & Write its pictures. Home
  opens the Look & Write path. Grown-ups card: Unlock whole path. First-visit
  practice word: つき, unscored, no pebble; a hand taps the tile for the
  first letter, then loops a drag of the next tile to its slot until the child
  does it (it never moves a tile itself). Picture stones are larger than
  Listen & Match stones; the picture is about 90 px, a little short of the
  spec's 3 cm.
- Path change (Nov 27): stones that aren't open aren't shown, on both paths;
  the next one appears when the one before reaches 3 stars (or all appear with
  Unlock whole path).
- 5 (Nov 27): the real pictures. Liz's sheets in art-source/vocab/ (4 x 2 grids in
  worksheet order, plus the chopsticks) are cut by scripts/cut-vocab-art.py into
  33 transparent 512 px WebP files in public/vocab/ (723 KB, precached). Polish: a
  thunk when a tile is picked up to drag, a twinkle with the star spray, a pebble
  clink (brighter for gold). Reduced motion: the bounce fades, the spray becomes a
  golden glow, pebbles fade in. Larger pictures on tablets (up to 340 px).
- Playtest fixes (Nov 28): a wobbly tap (lifted within 30 px of where it
  landed) is a tap, in both games. The say-it-again button is a play button at
  the picture's lower right (on a phone, under はし's second picture); the
  mascot left the game's top row. Home is the full-size button at the top left
  on both games and both paths. Holding
  the old button on an iPad left the game silent: iOS had "interrupted" the
  audio and the app only woke it from "suspended". Now any tap wakes it from
  either, and the game screens turn off the iOS long-press bubble.
- The top bar holds only navigation and settings, the same on every page; a
  game's own things stay out of it. So in both games the pebble tray has its
  own row under the top bar (Liz, Nov 28).
- A dragged tile counts as a wrong tile only when it is let go right over an
  empty slot. Let go short of the slots (even within the generous reach that
  still takes a right tile), or after a short drag back near where it started,
  a wrong tile just slides home and costs nothing (Liz, Nov 28).
- Home goes straight home in both games, no prompt. A game left part way is
  kept per level in IndexedDB (`inProgress`, after every tile or tap) and the
  same stone carries on there; a finished game clears it. Left after the last
  find or word but before the stars, the game is still scored (Liz, Nov 28).
- No grown-ups switch for either game any more: both are always on the home
  screen. The switches were for testing (Liz, Nov 28).
- Word clips are 四国めたん ツンツン, like the kana. A one-kana word (め, て, き,
  か, は) plays its kana's clip and has no word clip, so a single kana sounds
  the same in every game (Liz, Nov 28).
- Theme stages, Colours, Shapes and Animals (spec "Expansion stages", Nov 28):
  stage ids `colours`, `shapes`, `animals` (not 3A–3C, so class set 3 can
  have those), `set: 0`, `kind: "theme"`, `branch: "2B"`. They follow 2B as
  three more stones along the path (Liz: not side by side), and open
  together when 2B reaches 3 stars (`opensAfter`); the mascot goes to the first
  without 3 stars. A theme stage's extra tile comes from its own words' kana.
  Tiles size for the stage's longest word (`--n`), so 5 tiles fit a phone.
  The first animals sheet drew a frog; Liz sent a new one with the fish, さかな.
  The shapes and animals sheets are cut with a margin and keep only each
  cell's own drawing (the elephant's trunk and the monkey's tail cross their
  cells). Colour splats are SVGs drawn by scripts/make-colour-pictures.mjs.
- Numbers stage (Dec 2): いち to じゅう with し and しち (what the class uses),
  a fourth theme stone after Animals, 10 words. きゅ and じゅ are joined tiles
  with their own kana clips. Block pictures by scripts/make-number-pictures.mjs;
  the stone shows 10 (`face` in the word list). Stars count words with a wrong
  tile as in 8. さん's pitch is set by hand (the engine said high-low). The word
  generator now holds a long vowel (きゅう) for at least 0.17 s; only きゅう and
  じゅう were remade with it.
- Newsletter stages (Dec 5, spec "Newsletter stages"): stage ids `body`,
  `food`, `sizes`, `fall`, `friends`, `kind: "newsletter"`, `set: 0`. They
  carry the main path on after 2B (`opensAfter`: 2B, then each the one before)
  and sit on the path after the theme stones, so 2B's 3 stars open Colours to
  Numbers and Body together. Up to 5 kana, small kana their own tiles (as in
  ちゃいろ). Stars scale with the word count, 7/8 and 5/8 rounded up
  (`starsForWords`); for 8 and 10 words that is what it was. たこ has two
  pictures like はし. Pictures cut from Liz's five sheets (food and friends
  are 5 across; friends cut with a margin, the tanuki's tail crossed into the
  fox's cell). 13 clips have a hand-set pitch where VOICEVOX's differed from
  the Tokyo accent: かお, おかあさん, おとうさん, おべんとう, おおきい, ちいさい,
  おもい, かるい, ながしかく, うしろ, あき, ねっこ, みず. A native speaker should
  check all 44.
- Orange (Dec 5): おれんじ joins Colours as its 9th word, spelled as on the
  teacher's worksheet; ちゃいろ stays. It comes last in the list so the other
  splats keep their shapes (each splat's seed is its place in the list).
- Golden stones and 2-star unlocks (Dec 6, Liz; spec "Golden stones"):
  every stone path opens the next stone at 2 stars (`UNLOCK_STARS`). Each
  Look & Write stage has a golden stone at its right, out at 3 stars
  (`GOLD_OPENS_AT`), with id `gold:<stage>` for its results and saved game.
  It plays with no spoken prompt, no play button and no word after a wrong
  tile; the finished word is said as the confirmation. 3 stars on it
  (`WREATH_STARS`) win a wreath of leaves, drawn in code (`WREATH` in
  stone-path.ts). The trail moves left on this path to make room for them
  on a phone.
- Golden stone spacing (Dec 6, Liz): no berries on the wreath. The golden
  stone sits level with its stone, 24–34 px out so its wreath clears it;
  rows are further apart on this path, the trail wanders less to the left,
  and a mascot on a stone with a golden stone stands at its left. An e2e test
  checks nothing overlaps and everything stays on screen, phone and tablet.
- Winter newsletter stage (Dec 31, spec "Winter newsletter stage"): stage id
  `winter`, a sixth newsletter stone after Friends, 9 words short to long: え,
  ゆき, はれ, かぜ, らくだ, がっこう, ひしがた, だいけい, ろっかっけい. に and
  あめ on the same newsletter were already in the game; なな is not (Numbers
  has しち) and stays out: a second spelling for seven would confuse (Liz,
  Dec 31). A small っ rides on the tile of the kana before it (Liz, Dec 31):
  ろっかっけい is ろっ かっ け い, がっこう is がっ こ う, and in Fall はっぱ is
  はっ ぱ and ねっこ is ねっ こ. `isTile` allows a kana + っ tile in newsletter
  words only. Such a tile is wide (Liz, Dec 31: smaller letters on it were
  confusing): `WIDE_TILE` 1.45 tile widths, class `wide` on the tile, letters
  drawn at full size with a set gap (`kanaSvg`, `SOKUON_ASPECT`, `SOKUON_GAP`
  in ui/dom.ts). Empty slots are all square, so their shape gives nothing
  away; a slot gets `wide` when its wide tile lands, as a blank takes its
  card's size in the sentence games (Liz, Dec 31). It counts as 1.45 tiles in `--n`, so winter's
  tiles are 47 px on a 360 px phone, like Body's. Wide tiles have kana clips
  (`JOINED_FILE`: gaxtsu, roxtsu, kaxtsu, haxtsu, nextsu; the engine says the
  kana cut short). The extra tile is never a wide tile, nor the kana a wide
  tile in the word starts with (`extraKana`); for stages without a っ tile
  the pool is what it was. The validator counts a hand-set accent in sounds,
  not tiles (ねっこ: 2 tiles, accent 3). Two earlier tries were dropped the
  same day: ろっかっけい as 7 small tiles sized on their own, then joined
  tiles with both letters squeezed onto a square tile. Pictures
  cut from Liz's 3 x 3 sheet (`ROWS` in cut-vocab-art.py; `HOLES` clears the
  gap between the camel's legs and keeps the snow white, `SEAL` closes the
  snow mound's outline; the flood fill now copies its mask, which newer
  Pillow needs). 8 clips made with VOICEVOX engine 0.26.2 (Linux build, same
  script; a remade たぬき matched the shipped raw clip to one sample level).
  Pitch set by hand for ゆき (the engine said high-low), ひしがた (it split
  the word and dropped after し) and ろっかっけい (falls after か). The work
  was done on a checkout three commits behind main (before the small-kana
  sounds of Dec 28) and moved onto main for the push: no file overlapped, and
  a wide tile plays its own clip, not the silent っ. The whole suite ran on
  that: unit and matcher tests, type check, build, budget, and every e2e test
  on tablet, phone and the built app (the precache count of kana clips went
  from 73 to 78).
