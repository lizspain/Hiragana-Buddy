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

**Decided (Liz, Dec 6):** the first draft was too simple (a beginner earned
gold first try on three-card sentences). Stages 1–2 stay short; from stage
3 each stage adds a piece of Japanese sentence structure, up to 7 cards.

| Stage | Cards | Pattern | Find & Fill's missing word | Examples |
| --- | --- | --- | --- | --- |
| 1 | 3 | N が います / あります | verb: います or あります (living or not) | ねこ が います。 |
| 2 | 4 | N は Adj です | adjective | ぞう は おおきい です。 |
| 3 | 5 | Who does what: N は N を V | verb or を | ねこ は さかな を たべます。 |
| 4 | 5 | When: きのう → ました, あした → ます | verb (its tense) | きのう は りんご を たべました。 |
| 5 | 4–6 | A describing word before its noun; place に | adjective, に, が, たくさん | うみ に ちいさい たこ が います。 |
| 6 | 4–5 | Where で, with whom と, how | で, と, はやく, ゆっくり | いぬ と こうえん で あそびます。 |
| 7 | 7 | N の うえ / した / なか / まえ / うしろ に | の, に, が, います / あります | き の うえ に とり が います。 |
| 8 | 4–7 | Two parts with から; あまり / ぜんぜん + a negative; N は N が Adj | から, を, verb, あまり, が, adjective | あめ が ふります から かさ を もちます。 ぞう は はな が ながい です。 |

8 sentences per stage, 64 in all; no missing word is a noun. Where a
sentence has more than one right word order (the place phrase or the thing
first: き の うえ に とり が います / とり が き の うえ に います), its other
orders are listed and **Line Up takes any of them**, then says the sentence
as the child built it. Each order has its own clip.

**Decided:** both. Claude drafts ~50 sentences on these six stages into a
review sheet so the games can be built now; a teacher or native speaker
checks them before they ship. Sentences from the class (newsletters,
worksheets) replace or join them as Liz sends them.

## Game 1: Fill in the word

- Picture on top, the sentence below as cards with one empty slot. The
  mascot says the whole sentence, with a soft chime where the gap is.
- **Decided (Liz, Dec 6):** the gap moves around within a stage, so the
  child finds where each kind of word goes, not just the last card: stage 1
  が or います, stage 2 は, the adjective or です, stage 3 は, を or the verb,
  and so on. No place holds more than half a stage's sentences.
- Three cards to choose from below, all the same kind of word as the
  answer where possible (います / あります / です; を / が / に).
- Right card: it hops into the slot, the full sentence is said again.
- Wrong card: it wiggles and slides back. **Decided (Liz, Dec 6):** the
  sentence is not read again (the speaker button replays it on request).
  The third wrong tap makes the right card glow (Listen & Match's hint).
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

**Sizing.** Every empty blank is two kana wide; a stage whose widest row
is over 16 kana is sized for two lines on a tablet rather than one line of
small kana (`sizeVars`).

## Data

`data/sentences.json`, one entry per sentence:

```json
{ "id": "s1-01", "stage": "1", "cards": ["ねこ", "が", "います"], "gap": 0,
  "choices": ["ねこ", "いぬ", "とり"], "picture": "neko", "en": "There is a cat." }
```

`gap` and `choices` are for Fill in the word; Build the sentence uses
`cards` in order, or any of `orders` (other right orders, the same cards). A unit test checks that every card's kana can be drawn
and has a clip, that every picture exists, and that no `choices` list
contains a second correct answer from a hand-kept list.

## Out of scope for v1

Kanji, typing or writing the sentence, conjugation drills, timed play.
