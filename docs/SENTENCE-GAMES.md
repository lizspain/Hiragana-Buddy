# Sentence games: design draft (grades 2–3)

Built 2026-12-05 (first version; the sentences await a teacher's check).
Two games, built like the earlier ones: one stone path
each, 1–3 stars, never discouraging. Build plan: `plans/grades-2-3.md`.
Liz's decisions (2026-12-05) are marked **Decided:**.

| Game | What the child does | Skill |
| --- | --- | --- |
| **Fill in the word** (working name) | Sees a picture, hears a sentence with one word missing, taps the card that fits | Particles and word meaning in a sentence |
| **Build the sentence** (working name) | Sees a picture, drags 3–5 word cards into order, then hears the sentence | Japanese word order |

**Decided:** short playful names in the style of "Listen & Match" and "Look &
Write". Working picks: **Find & Fill** and **Line Up**. Icons to match.

## Who sees them

- **Decided:** separate settings. Katakana keeps its own switch; a second
  grown-ups' switch, **Sentence games**, puts both games on the home screen.
  Both off by default, so kindergartners see none of it.

## Reading

CLAUDE.md asks that every screen after word entry be usable without reading.
That was written for kindergartners. Sentence cards need kana text:

- Every card says its word when tapped; the whole sentence replays from the
  speaker (the mascot), as in Listen & Match.
- The picture carries the meaning, so a child who reads slowly can still
  get there by sound.
- No English on the child's screens. Grown-ups' view lists each sentence
  with its English.
- **Decided:** kana text on cards is fine for grades 2–3.
- **Decided:** spaces between words (わたし は ねこ が すき です), as
  first-grade textbooks write them.

## Sentences

Kana only, no kanji, written with spaces between words (as above). Built from
words the app already has pictures for (Look & Write: いぬ ねこ とり うさぎ ぞう
さかな りんご みかん いちご みず はな ほし おかあさん…) and the grammar core of
the common-words list (は が を に で の も, です/ます, これ/それ, なに/どこ).

Stages, easiest first. **Decided (Liz, Dec 5):** Find & Fill never leaves
out a noun. The missing word is a verb, adjective, adverb or particle
(Japanese has no articles; particles do that work), since that is what
grades 2–3 need most.

| Stage | Pattern | Find & Fill's missing word | Examples |
| --- | --- | --- | --- |
| 1 | N が います / あります | verb: います or あります (living or not) | ねこ が います。 りんご が あります。 |
| 2 | N は Adj です | adjective | ぞう は おおきい です。 りんご は あかい です。 |
| 3 | N を V ます | verb | りんご を たべます。 みず を のみます。 |
| 4 | N が すき / きらい です | particle が | いぬ が すき です。 |
| 5 | Place に N が います | particle に | うみ に さかな が います。 |
| 6 | Questions | particle は | これ は なん です か。 |
| 7 | Adverbs | adverb: とても, たくさん, ゆっくり, はやく | ぞう は とても おおきい です。 かめ は ゆっくり あるきます。 |

8 sentences per stage, 56 in all. Missing words: 16 verbs, 8 adjectives,
8 adverbs, 24 particles, no nouns.

**Decided:** both. Claude drafts ~50 sentences on these six stages into a
review sheet so the games can be built now; a teacher or native speaker
checks them before they ship. Sentences from the class (newsletters,
worksheets) replace or join them as Liz sends them.

## Game 1: Fill in the word

- Picture on top, the sentence below as cards with one empty slot. The
  mascot says the whole sentence, with a soft chime where the gap is.
- Three cards to choose from below, all the same kind of word as the
  answer where possible (います / あります / です; を / が / に).
- Right card: it hops into the slot, the full sentence is said again.
- Wrong card: it wiggles and slides back; the sentence replays. The third
  wrong tap makes the right card glow (Listen & Match's hint).
- A game is 8 sentences. Stars from first-tap hits, Listen & Match's
  thresholds: 7+ → 3, 5+ → 2, else 1.
- Distractors: same word type (a noun gap gets nouns, a particle gap
  particles), never one that also makes a correct sentence (ねこ が / ねこ も
  both work; only one may be on the board).
- **Decided (Liz, Dec 2026):** the empty slot is one fixed size (two kana
  wide) whatever word goes there, in both games, so its size never gives the
  answer away. It grows or shrinks to the card once one lands.
- **Decided (Liz, Dec 2026):** filling a blank never moves a word to another
  line. Where a sentence wraps, its line breaks are worked out once from the
  wider of each word's card and the blank, so an empty blank already sits on
  the line its word will have.

## Game 2: Build the sentence

- Picture on top, an empty row of slots (all one size, as in Game 1), the
  sentence's cards shuffled below.
- **Decided (Liz, Dec 2026):** the sentence is not said until the child has
  built it: hearing it first reads the word order out. So there is no
  say-it-again button, and a wrong card doesn't replay anything. Each card
  still says its own word as it lands.
- Drag a card to a slot or tap it to send it to the next empty slot (Look &
  Write's tile rules, reused). A card in the wrong place slides back with a
  wiggle; nothing is marked wrong. After three misses on one slot, the right
  card glows.
- When the row is complete the sentence is said with the cards lighting up
  one by one.
- A game is 5 sentences, 3–5 cards each. Stars from sentences built with no
  card sliding back: 5 → 3, 3+ → 2, else 1.
- **Decided:** a particle is always its own card (ねこ | が | います), from
  the first sentence, matching the word spacing.

## Shared pieces (reused, not rebuilt)

- Stone path, stars, unlocks, arrival animations: `screens/stone-path.ts`.
- Results and stars: `match/results.ts`; results rows: `match/progress.ts`.
- Tiles, slots and drag: `src/vocab`.
- Pictures: Look & Write's WebP pictures. New pictures (うみ, a cat under a tree)
  only for scenes the stage needs.
- Words: `data/ja-common-words.json` (grammar core), Look & Write's words.

## Audio

- Every card: a word clip (VOICEVOX, `scripts/gen-kana-audio.ts --words`,
  as Look & Write does).
- Every sentence: one clip of the whole sentence, so pitch and rhythm
  are natural, not a word-by-word join. The gap chime is a separate sound.
- **Decided:** VOICEVOX now, so the games can be played; a native-speaker
  recording replaces it later (`docs/RECORDING.md`). Sentence pitch is
  harder for an engine, so the clips get checked by ear.

## Data

`data/sentences.json`, one entry per sentence:

```json
{ "id": "s1-01", "stage": "1", "cards": ["ねこ", "が", "います"], "gap": 0,
  "choices": ["ねこ", "いぬ", "とり"], "picture": "neko", "en": "There is a cat." }
```

`gap` and `choices` are for Fill in the word; Build the sentence uses
`cards` in order. A unit test checks that every card's kana can be drawn
and has a clip, that every picture exists, and that no `choices` list
contains a second correct answer from a hand-kept list.

## Out of scope for v1

Kanji, typing or writing the sentence, conjugation drills, timed play.
