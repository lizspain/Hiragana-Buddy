// data/ja-common-words.json (built by scripts/build-common-words.mjs): checks the
// app can use every word as it stands, whatever the review changes later.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HIDDEN_KANA, MAX_MORAE, moraCount } from "./kana";

interface Word {
  rank: number;
  kana: string;
  kanji?: string;
  en: string;
  pos: string;
  grammar?: boolean;
  picture?: boolean;
  mora: number;
}
const { words } = JSON.parse(readFileSync(new URL("../../data/ja-common-words.json", import.meta.url), "utf8")) as { words: Word[] };
const strokes = JSON.parse(readFileSync(new URL("../../data/kana-strokes.json", import.meta.url), "utf8")).kana as Record<string, unknown>;

describe("ja-common-words", () => {
  it("has 1,000 words ranked 1 to 1,000", () => {
    expect(words).toHaveLength(1000);
    expect(words.map((w) => w.rank)).toEqual(words.map((_, i) => i + 1));
  });

  it("spells every word with kana the app can draw, within the mora limit", () => {
    for (const w of words) {
      const glyphs = [...w.kana];
      expect(glyphs.every((k) => k in strokes && !HIDDEN_KANA.has(k)), w.kana).toBe(true);
      expect(w.mora).toBe(moraCount(glyphs));
      expect(w.mora).toBeLessThanOrEqual(MAX_MORAE);
      expect(w.en.length, w.kana).toBeGreaterThan(0);
    }
  });

  it("holds the words a sentence needs: particles, endings, pointing and question words", () => {
    const grammar = new Set(words.filter((w) => w.grammar).map((w) => w.kana));
    for (const k of ["は", "が", "を", "に", "で", "と", "の", "も", "へ", "か", "から", "まで", "です", "ます", "ない", "これ", "それ", "この", "ここ", "どこ", "なに", "だれ"]) {
      expect(grammar.has(k), k).toBe(true);
    }
    expect(grammar.size).toBeGreaterThanOrEqual(100);
  });

  it("puts particles first: の, は, に, を in the top ten", () => {
    const top = words.slice(0, 10).map((w) => w.kana);
    for (const k of ["の", "は", "に", "を"]) expect(top).toContain(k);
  });

  it("leaves out words not for young children", () => {
    const bannedKanji = /[殺死銃爆撃血]/;
    const bannedWords = new Set(["ばか", "バカ", "くそ", "クソ", "おまえ", "てめえ", "きさま", "ころす", "しぬ"]); // whole words: やくそく is fine
    for (const w of words) {
      expect(bannedKanji.test(w.kanji ?? ""), w.kana).toBe(false);
      expect(bannedWords.has(w.kana), w.kana).toBe(false);
    }
  });

  it("never marks a grammar word as pictured (は the particle is not は the tooth)", () => {
    expect(words.filter((w) => w.grammar && w.picture)).toEqual([]);
  });
});
