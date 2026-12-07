// Katakana opens itself (Liz, Dec 6 2026): once every basic hiragana, あ to ん,
// has 2 stars or more as a single letter in the writing game, the grown-ups'
// Katakana setting turns on, once. A grown-up can still turn it off, and it
// stays off: the unlock never happens twice.

import { charts } from "./data";
import { HIDDEN_KANA } from "./engine/kana";

/** Best stars every letter needs. */
export const KATAKANA_GOAL_STARS = 2;

/** The 46 basic hiragana, あ to ん: the chart's first page. */
export const KATAKANA_GOAL_KANA: readonly string[] = charts.basic.flat().filter((k): k is string => !!k && !HIDDEN_KANA.has(k));

/** Whether every goal letter has its stars, given each letter's best stars. */
export const hiraganaGoalMet = (best: (kana: string) => number, kana: readonly string[] = KATAKANA_GOAL_KANA): boolean =>
  kana.every((k) => best(k) >= KATAKANA_GOAL_STARS);
