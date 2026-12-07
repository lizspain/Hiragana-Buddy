import { describe, expect, it } from "vitest";
import { hiraganaGoalMet, KATAKANA_GOAL_KANA } from "./katakana-unlock";

describe("katakana unlocks itself", () => {
  it("asks for the 46 basic hiragana, あ to ん, and nothing else", () => {
    expect(KATAKANA_GOAL_KANA).toHaveLength(46);
    expect(KATAKANA_GOAL_KANA[0]).toBe("あ");
    expect(KATAKANA_GOAL_KANA).toContain("ん");
    expect(KATAKANA_GOAL_KANA).not.toContain("が");
    expect(KATAKANA_GOAL_KANA).not.toContain("ゃ");
  });

  it("opens when every one has 2 stars or more", () => {
    expect(hiraganaGoalMet(() => 2)).toBe(true);
    expect(hiraganaGoalMet((k) => (k === "ん" ? 3 : 2))).toBe(true);
  });

  it("waits while any letter has fewer than 2, or none", () => {
    expect(hiraganaGoalMet((k) => (k === "ぬ" ? 1 : 3))).toBe(false);
    expect(hiraganaGoalMet((k) => (k === "を" ? 0 : 3))).toBe(false);
    expect(hiraganaGoalMet(() => 0)).toBe(false);
  });
});
