// The sentence games' sentences and stages (docs/SENTENCE-GAMES.md
// "Sentences", "Data"). data/sentences.json is a draft: every sentence
// carries `review: true` until a teacher or native speaker checks it.

import raw from "../../data/sentences.json";

export interface Sentence {
  id: string;
  stage: string;
  /** The sentence's words in order: one card each, particles their own card. */
  cards: string[];
  /** Other word orders that are just as right (Line Up takes any): the same cards. */
  orders?: string[][];
  /** Find & Fill: the card left out. */
  gap: number;
  /** What the missing word is: never a noun (Liz, Dec 5: grades 2–3 need the rest most). */
  gapKind: "verb" | "adjective" | "adverb" | "particle";
  /** Find & Fill: the cards offered in the gap, the answer first. */
  choices: string[];
  /**
   * A Look & Write picture, in public/vocab/, or none: grades 2–3 read the
   * sentence, so a picture is a help, not a must (Liz, Dec 6).
   */
  picture?: string;
  /** For grown-ups only. */
  en: string;
  review?: boolean;
}

export interface SentenceStage {
  id: string;
  /** What the stage practises, for grown-ups. */
  note: string;
  sentences: readonly Sentence[];
}

const data = raw as { meta: { stages: Record<string, string> }; sentences: Sentence[] };

export const SENTENCES: readonly Sentence[] = data.sentences;

export const SENTENCE_STAGES: readonly SentenceStage[] = Object.entries(data.meta.stages).map(([id, note]) => ({
  id,
  note,
  sentences: SENTENCES.filter((s) => s.stage === id),
}));

/**
 * Each stage's stone picture: its first picture that no earlier stone shows,
 * so no two stones on a path look alike (Liz, Dec 6). A stage with none left
 * has no entry (its stone shows the game's icon).
 */
export const STONE_PICTURES: ReadonlyMap<string, string> = (() => {
  const used = new Set<string>();
  const out = new Map<string, string>();
  for (const st of SENTENCE_STAGES) {
    const pic = st.sentences.map((s) => s.picture).find((p): p is string => !!p && !used.has(p));
    if (pic) {
      used.add(pic);
      out.set(st.id, pic);
    }
  }
  return out;
})();

export const sentenceStageById = (id: string): SentenceStage | undefined => SENTENCE_STAGES.find((s) => s.id === id);

/** Every right word order: the sentence's own first, then its `orders`. */
export const rightOrders = (s: Sentence): string[][] => [s.cards, ...(s.orders ?? [])];

/** The sentence as one line, with the spaces the cards show (ねこ が います。); `order` picks another right order. */
export const sentenceText = (s: Sentence, order = 0): string => `${rightOrders(s)[order].join(" ")}。`;

/** The clip id for a right order: the sentence's own id, then `s5-03~1` for its first other order. */
export const orderClipId = (s: Sentence, order = 0): string => (order ? `${s.id}~${order}` : s.id);

/**
 * What a one-kana card is said as: は and へ as particles say "wa" and "e"
 * (the kana clips of わ and え); を already sounds like お.
 */
export const PARTICLE_SOUND: Readonly<Record<string, string>> = { は: "わ", へ: "え" };

/** The two games: names (Liz, Dec 5: short and playful), stone ids, sizes. */
export const SENTENCE_GAMES = {
  fill: { name: "Find & Fill", perGame: 8 },
  lineup: { name: "Line Up", perGame: 5 },
} as const;
export type SentenceGameKind = keyof typeof SENTENCE_GAMES;

/** A stone's id in the results store: one path per game ("fill-1", "lineup-3"). */
export const stoneId = (game: SentenceGameKind, stage: string) => `${game}-${stage}`;
