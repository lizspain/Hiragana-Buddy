# Grades 2–3 content: build plan

Branch: `grades-2-3`, from `main` at 8c05c18 (PR #11: Look & Write with the
Numbers stage). The non-negotiables in `CLAUDE.md` apply to everything here.

## Scope (Liz, 2026-12-03)

1. Expanded vocabulary translations (Mode A dictionary)
2. Katakana practice (writing)
3. More, harder words for Look & Write
4. Katakana in Listen & Match
5. Sentence game 1: fill in the missing word
6. Sentence game 2: build the sentence from word cards (harder)

## What exists today

| Piece | State | What the new work needs |
| --- | --- | --- |
| `data/kana-strokes.json` | 87 hiragana glyphs + ー; no katakana | Rebuild with `scripts/build_kana_strokes.py` to add katakana from KanjiVG (same format, same matcher) |
| `data/kana-table.json` | Hiragana chart layout | A katakana chart (same layout, code point +0x60) |
| `data/en-names-words.json` | 176 names, 44 words | More words, grouped by theme |
| `data/vocab-words.json` | Look & Write stages 1A, 1B, 2A, 2B, Animals, Numbers | New stages with longer words, っ, joined tiles, katakana loanwords |
| `public/audio/kana` | Hiragana clips | Katakana sounds the same: reuse the hiragana clip, no new recordings |
| `public/audio/words` | Word clips (VOICEVOX, `scripts/gen-kana-audio.ts --words`) | Clips for new words and whole sentences |
| `src/match` | Listen & Match sets, scoring, path, results | Katakana sets; shared results and path reused by the sentence games |
| `src/vocab` | Look & Write game, stages, drag | Tile drag reused for word cards |

## Proposed order

Each milestone ends with a push to the branch preview for Liz to try.

1. **Katakana data.** Rebuild stroke data with katakana, katakana chart,
   check glyphs against `reference/kana-preview.png`-style preview, matcher
   tests on a few katakana.
2. **Katakana writing.** Chart toggle ひらがな / カタカナ; writing flow
   unchanged. Names in Mode A can be written in katakana (the dictionary
   already holds katakana).
3. **Katakana Listen & Match.** New sets (same sizes and stars as hiragana),
   their own stones on the path after the hiragana sets.
4. **Vocabulary.** More dictionary words; new Look & Write stages.
5. **Fill in the word.** Picture + sentence spoken aloud with one gap; tap
   the word card that fits.
6. **Build the sentence.** Hear the sentence, drag word cards into order;
   particles (は、を、に) as their own cards.

## Open questions for Liz

| Question | Why it matters |
| --- | --- |
| How does a child reach grade 2–3 content: a parent switch (like the existing one), its own path after the current stages, or both? | Decides whether younger kids ever see katakana and sentences |
| Katakana writing: all 46 basic + voiced, or a starter set first? | Size of milestone 2 |
| "Expanded vocabulary translations": more English words for Mode A, more Japanese words for Look & Write, or both? Any themes you want (school, food, family, colours, days)? | Word list content |
| Which word list are we drawing from (a textbook, a class list, your own)? | Matching what the class actually learns |
| Look & Write harder stages: longer words, katakana loanwords (パン, テレビ), or both? Pictures needed for each: will you send sprite sheets again? | Art is the slow part |
| Sentences: what grammar level? e.g. 「ねこが います」, 「りんごを たべます」, 「がっこうに いきます」 | Sets the card set and the sentence list |
| Sentences show kana text on cards: OK for this age, given "usable without reading" was written for kindergartners? Every card and sentence will still be tappable to hear. | Core design of both sentence games |
| Sentence game names and icons | UI, like "Look & Write" |
| Sentence audio: VOICEVOX as for words, or a native-speaker recording for sentences? (`docs/RECORDING.md`) | Pitch accent on whole sentences is harder to get right by engine |
| Design docs: write `docs/` design notes for the two sentence games first (like `LISTEN-MATCH.md`), before code? | Matches how the earlier games were built |

## Vocabulary list (from the Write a word thread, 2026-12-03)

Size is not the constraint: `en-names-words.json` already loads on demand
(`loadDictionary()`), outside the 150 KB first-load budget. 1,000 entries is
about 35–40 KB of JSON (12–15 KB gzipped).

Proposed route (not yet decided):

- A build script makes a curated list: a child-level English word list,
  candidates looked up in JMdict (CC BY-SA, credit in About) for kana
  readings and "common" flags, output in the current JSON format.
- An AI draft may speed up the first pass; a teacher or native speaker
  reviews everything in a spreadsheet before it ships. Nothing changes at
  runtime; no network calls.
- Concrete words a child would type (animals, food, family, toys, body,
  nature, places, colours, numbers, greetings, a few plain verbs and
  adjectives), not "most common words" lists.
- Flag loanwords (cake → ケーキ) so "the Japanese word" isn't the same
  sound-spelling offered twice.
- Kana only, never kanji; 14-mora limit applies.
- Two-meaning words (bat, watch): one chosen meaning or two choices, like はし.
- Match the class and Look & Write (し/しち for 4/7, same spellings in both
  games).
- First step offered: a ~300-word review sheet from Look & Write's themes and
  the class lists, then grow to 1,000.

## Milestone notes

- 1 (Dec 3): katakana data. `kana-strokes.json` now has 90 katakana from
  KanjiVG (hiragana entries byte-for-byte unchanged); the build script keeps
  existing glyphs whose SVG isn't in the source folder. `kana-table.json`
  has katakana entries (same romaji and sound, `hiragana` names the partner
  for shared clips) and `katakanaCharts`. ヰヱヴヵヶヷヸヹヺ hidden.
  Preview: `reference/katakana-preview.png`. Matcher tests now report
  hiragana and katakana separately; katakana meets every bar.
- 2 (Dec 3): katakana writing, behind a grown-ups' setting "Katakana" (off
  by default, so kindergartners see no change). When on, the letter chart
  and the word screen get a ひらがな / カタカナ switch (`scriptSwitch` in
  `screens/chart.ts`); the chart remembers the last script; the word screen
  turns its tiles and choice chips into the chosen script. Katakana play the
  hiragana clips (`kataToHira` in `ui/audio.ts`); small katakana join
  morae like small hiragana; ー expands to a katakana vowel after katakana.
  Tests: `e2e/katakana.spec.ts` (write ア → 3 stars; ネコ word), unit tests
  in `engine/kana.test.ts`. 
- Default script (Liz, Dec 3, as her daughter's immersion school teaches):
  loanwords in katakana (cake → ケーキ), names in hiragana (Emma → えま).
  Also: an English word's "Sounds like" spelling in katakana (ドッグ) and its
  Japanese word in hiragana (いぬ); anything typed as romaji in hiragana.
  Decided in `convertInput` (`script`, `loanword`). A loanword (its
  Japanese word is the same sound-spelling) shows no choice chips. The
  grown-up's pick on the switch holds until the box is cleared. With the
  setting off, everything stays hiragana.
- 3 (Dec 4): the 1,000 most common Japanese words, for the sentence games
  (Liz: they need the non-picture grammar words, not only a children's
  picture list). `data/ja-common-words.json`, built by
  `scripts/build-common-words.mjs` from FrequencyWords' 2016 Japanese
  subtitle list (ranking; the 2018 list drops particles) and JMdict
  (readings, meanings, word types). Both CC BY-SA 4.0; credit in
  `data/ATTRIBUTION.md`, and in About once a game loads the list (it isn't
  loaded yet, so it isn't in the build).
  - Each word: rank, kana (shown), kanji (later grades; off for kana words),
    en, pos, `grammar` (118 sentence-building words), `picture` (40
    already pictured in the app), mora. 27 KB gzipped.
  - A hand-checked core of 57 grammar words (particles, です/ます endings,
    これ/この/ここ/どこ, なに/だれ/いつ, わたし/あなた, そして/でも) is always in.
    The subtitle tokeniser splits です, ます, ない, でも, ください…, so their
    ranks are estimated and marked.
  - Left out: JMdict's vulgar/rude/derogatory/sensitive words, a block list
    and any word with 殺 死 銃 爆 撃 殴 襲 刑 罪 犯 暴 葬 墓 酒 麻 弾 拳 遺 盗 狂
    (293 forms, listed with reasons in `reference/ja-common-words-excluded.csv`).
  - Review: `reference/ja-common-words-review.csv` (opens in Excel or
    Sheets), with an "ok? (y/n)" and a notes column. 231 rows are flagged
    (another common reading, matched from a verb fragment, estimated rank).
    Subtitles lean adult: police and crime words (けいさつ, じけん, たいほ)
    remain and need a teacher's eye.
  - Rebuild: `node scripts/build-common-words.mjs <ja_50k.txt> <JMdict_e.xml>`
    (sources are not in the repo).
- 4 (Dec 5): Liz: use the words not flagged for hand-checking now. Each
  flagged word carries `review: true` in the JSON (231); the other 769 are
  in use. Write a word looks them up from English after the hand-made
  dictionary and names (fast → はやい, where → どこ, television → テレビ, in
  katakana when the setting is on): the Japanese word is the only spelling,
  so no choice chips. Keys are each plain English gloss ("to eat" → eat);
  particles, endings, suffixes and expressions have no English key and are
  left for the sentence games. When a flagged word is checked, take its
  `review` off (or fix the script) and it joins in. About credits the list.
  The list is its own chunk (94 KB, cached for offline); first load 57.4 KB.
  Note: an English key can shadow romaji typed for a different word
  (same → おなじ, not さめ), as dictionary words already did.
- 5 (Dec 5): katakana Listen & Match. With the Katakana setting on, seven
  katakana stones follow the six hiragana ones on the path (`KATAKANA_SETS`,
  `pathSets()` in `match/sets.ts`): kata-1…6 are the hiragana stones' kana
  in katakana (same sounds, so the same sound rules), kata-7 is look-alikes
  シツソンワウメヌ. kata-1 opens when the last hiragana stone has 2 stars,
  or with "Unlock whole path". Same game, stars and clips (katakana play
  the hiragana clips). The sound rules compare sounds across scripts: a
  set never holds け and ケ, and a My word set of a katakana word (ネコ) is
  padded with katakana. Tests: `match/progress.test.ts`,
  `e2e/match-katakana.spec.ts` (play カ… to 3 stars).
- Sentence games: design in `docs/SENTENCE-GAMES.md`. Liz's decisions
  (Dec 5): short playful names (working: Find & Fill, Line Up); their own
  grown-ups' setting, separate from Katakana; kana on cards is fine; spaces
  between words; Claude drafts sentences for a teacher's check, class
  sentences join later; particles always their own card; VOICEVOX now,
  recording later.
- Look & Write harder stages: waiting on a word list and pictures.
- 6 (Dec 5): the sentence games, Find & Fill and Line Up, behind their own
  grown-ups' switch "Sentence games" (off by default) with its own "Unlock
  whole path". Each game has its own stone path of six stages.
  - Sentences: `data/sentences.json`, 48 (6 stages × 8), drafted by Claude
    from words Look & Write has pictures for, rebuilt by
    `node scripts/sentences-src.mjs`. All carry `review: true`; the teacher's
    sheet is `reference/sentences-review.csv`. Stage 1 gaps the picture word,
    2 the describing word, 3–6 a particle (を, が, に, は).
  - Find & Fill (`sentence/fill.ts`, `screens/fill.ts`): 8 sentences; the
    sentence is read card by card with a chime at the gap; stars from first
    taps on Listen & Match's scale.
  - Line Up (`sentence/lineup.ts`, `screens/lineup.ts`): 5 of the stage's
    sentences; tap or drag cards into slots (Look & Write's rules); stars:
    5 clean → 3, 3+ → 2. On a phone a long sentence wraps to two rows.
  - Cards are drawn from the stroke data (`wordSvg`); a one-kana card plays
    its kana clip, particle は and へ as わ and え.
  - Audio: `node scripts/gen-kana-audio.ts --sentences` → 48 sentence clips
    and 67 card clips in `public/audio/sentences/` (VOICEVOX 四国めたん,
    about 1 MB, cached for offline). The engine read every particle right.
    For Liz's ear: あります, なげます and かるい were split by the engine
    and merged into one phrase; listen for odd pitch.
  - Results in `sentenceResults` (backup version 4), games left part way
    kept like the others.
  - Tests: `sentence/sentence.test.ts`, `e2e/sentences.spec.ts`.
- 7 (Dec 5): Liz: Find & Fill should practise verbs, adjectives, adverbs
  and particles ("articles"), not noun vocabulary. Now no sentence leaves
  out a noun: stage 1 asks います or あります, stage 3 the verb, and a new
  stage 7 the adverb (とても, たくさん, ゆっくり, はやく). 56 sentences;
  missing words: 16 verbs, 8 adjectives, 8 adverbs, 24 particles. Each
  sentence carries `gapKind`, and a unit test keeps nouns out. The review
  sheet has a "kind" column. 7 new card clips; unused ones removed.
- Katakana opens itself (Dec 6, Liz): once every basic hiragana あ to ん
  (46, the chart's first page) has 2 stars or more as a single letter in
  the writing game, the Katakana setting turns on, once
  (`katakana-unlock.ts`, `unlockKatakana()` in store.ts, run after every
  writing session and on load). `katakanaEarned` keeps it from happening
  twice, so a grown-up who turns it off keeps it off. The chart's カタカナ
  chip glows, with a burst of stars, until it's first tapped
  (`katakanaNew`). Every stone path now opens the next stone at 2 stars.
