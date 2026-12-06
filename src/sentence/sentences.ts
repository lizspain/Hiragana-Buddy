// The sentence games' sentences and stages (docs/SENTENCE-GAMES.md
// "Sentences", "Data"). data/sentences.json is a draft: every sentence
// carries `review: true` until a teacher or native speaker checks it.

import raw from "../../data/sentences.json";

export interface Sentence {
  id: string;
  stage: string;
  /** The sentence's words in order: one card each, particles their own card. */
  cards: string[];
  /** Find & Fill: the card left out. */
  gap: number;
  /** What the missing word is: never a noun (Liz, Dec 5: grades 2–3 need the rest most). */
  gapKind: "verb" | "adjective" | "adverb" | "particle";
  /** Find & Fill: the cards offered in the gap, the answer first. */
  choices: string[];
  /** A Look & Write picture, in public/vocab/. */
  picture: string;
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

export const sentenceStageById = (id: string): SentenceStage | undefined => SENTENCE_STAGES.find((s) => s.id === id);

/** The sentence as one line, with the spaces the cards show (ねこ が います。). */
export const sentenceText = (s: Sentence): string => `${s.cards.join(" ")}。`;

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
