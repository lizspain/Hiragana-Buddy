import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HIDDEN_KANA } from "../engine/kana";
import { FillGame } from "./fill";
import { dealCards, LineUpGame, lineUpStars } from "./lineup";
import { orderClipId, SENTENCE_GAMES, SENTENCE_STAGES, SENTENCES, sentenceStageById, STONE_PICTURES, stoneId } from "./sentences";

function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const strokes = JSON.parse(readFileSync(new URL("../../data/kana-strokes.json", import.meta.url), "utf8")).kana as Record<string, unknown>;
const pub = (p: string) => new URL(`../../public/${p}`, import.meta.url);

/**
 * Choices that would also make a right sentence, kept by hand (docs/SENTENCE-GAMES.md
 * "Game 1"): ねこ が / ねこ も both work, so も is never offered where が is the answer.
 */
const ALSO_RIGHT: Record<string, string[]> = { が: ["も", "は"], を: ["も"], に: ["にも", "と"], は: ["も", "が"], へ: ["に"] };

describe("the sentence list", () => {
  it("has eight stages of eight sentences", () => {
    expect(SENTENCE_STAGES.map((s) => s.id)).toEqual(["1", "2", "3", "4", "5", "6", "7", "8"]);
    for (const s of SENTENCE_STAGES) expect(s.sentences, s.id).toHaveLength(8);
  });

  it("draws every card with kana the app has, 3 to 7 cards a sentence", () => {
    for (const s of SENTENCES) {
      for (const k of [...s.cards.join(""), ...s.choices.join("")]) expect(k in strokes && !HIDDEN_KANA.has(k), `${s.id} ${k}`).toBe(true);
      expect(s.cards.length, s.id).toBeGreaterThanOrEqual(3);
      expect(s.cards.length, s.id).toBeLessThanOrEqual(7);
    }
  });

  it("starts simple and grows: stages 1–2 short, then longer sentences (Liz, Dec 6)", () => {
    const most = (id: string) => Math.max(...sentenceStageById(id)!.sentences.map((s) => s.cards.length));
    const mean = (id: string) => sentenceStageById(id)!.sentences.reduce((n, s) => n + s.cards.length, 0) / 8;
    expect(most("1")).toBe(3);
    expect(most("2")).toBe(4);
    for (const id of ["3", "4", "5", "6", "7", "8"]) expect(mean(id), id).toBeGreaterThan(mean("2"));
    expect(most("7")).toBe(7);
    expect(most("8")).toBe(7);
  });

  it("lists other right orders only as the same cards rearranged", () => {
    for (const s of SENTENCES)
      for (const o of s.orders ?? []) {
        expect([...o].sort(), s.id).toEqual([...s.cards].sort());
        expect(o.join(" "), s.id).not.toBe(s.cards.join(" "));
        expect(o.at(-1), `${s.id}: the verb stays last`).toBe(s.cards.at(-1));
      }
  });

  it("never leaves out a noun: verbs, adjectives, adverbs and particles only", () => {
    const kinds = new Map<string, number>();
    for (const s of SENTENCES) kinds.set(s.gapKind, (kinds.get(s.gapKind) ?? 0) + 1);
    expect([...kinds.keys()].sort()).toEqual(["adjective", "adverb", "particle", "verb"]);
    for (const [k, n] of kinds) expect(n, k).toBeGreaterThanOrEqual(4);
  });

  it("moves the gap around within a stage: no place in the sentence holds more than half", () => {
    for (const st of SENTENCE_STAGES) {
      const at = new Map<string, number>();
      for (const s of st.sentences) {
        const place = s.gap === s.cards.length - 1 ? "last" : String(s.gap);
        at.set(place, (at.get(place) ?? 0) + 1);
      }
      expect(at.size, st.id).toBeGreaterThanOrEqual(2);
      for (const [place, n] of at) expect(n, `stage ${st.id}, gap ${place}`).toBeLessThanOrEqual(4);
    }
  });

  it("offers three different choices, the answer first, none also right", () => {
    for (const s of SENTENCES) {
      expect(s.choices[0], s.id).toBe(s.cards[s.gap]);
      expect(new Set(s.choices).size, s.id).toBe(3);
      for (const c of s.choices.slice(1)) expect(ALSO_RIGHT[s.choices[0]] ?? [], `${s.id}: ${c}`).not.toContain(c);
    }
  });

  it("shows a picture the app ships, and has a clip for every sentence and longer card", () => {
    const manifest = JSON.parse(readFileSync(pub("audio/sentences/manifest.json"), "utf8")) as Record<string, string>;
    for (const s of SENTENCES) {
      if (s.picture) expect(existsSync(pub(`vocab/${s.picture}`)), s.picture).toBe(true);
      expect(manifest[s.id], s.id).toBeTruthy();
      (s.orders ?? []).forEach((_, i) => expect(manifest[orderClipId(s, i + 1)], `${s.id} order ${i + 1}`).toBeTruthy());
      for (const c of [...s.cards, ...s.choices]) if (c.length > 1) expect(manifest[`card:${c}`], c).toBeTruthy();
    }
    for (const f of Object.values(manifest)) if (typeof f === "string" && f.endsWith(".mp3")) expect(existsSync(pub(`audio/sentences/${f}`)), f).toBe(true);
  });

  it("is still a draft: every sentence waits for a teacher's check", () => {
    expect(SENTENCES.every((s) => s.review)).toBe(true);
  });

  it("gives every stone on a path its own picture", () => {
    const pics = SENTENCE_STAGES.map((s) => STONE_PICTURES.get(s.id));
    expect(pics.every(Boolean)).toBe(true);
    expect(new Set(pics).size).toBe(pics.length);
  });

  it("names each game's stones apart", () => {
    expect(stoneId("fill", "1")).toBe("fill-1");
    expect(stoneId("lineup", "6")).toBe("lineup-6");
  });
});

describe("Find & Fill", () => {
  const stage = SENTENCE_STAGES[0];

  function play(g: FillGame, wrongFirst = 0) {
    g.unlock();
    const wrong = g.choices.filter((c) => c !== g.answer);
    for (let i = 0; i < wrongFirst; i++) {
      expect(g.tap(wrong[i % wrong.length]).kind).toBe("wrong");
      g.unlock();
    }
    const r = g.tap(g.answer!);
    expect(r.kind).toBe("found");
    g.next();
  }

  it("plays 8 sentences; all first tap → 3 stars", () => {
    const g = new FillGame(stage, seeded(1));
    expect(g.sentences).toHaveLength(8);
    for (let i = 0; i < 8; i++) play(g);
    expect(g.done).toBe(true);
    expect(g.hits).toBe(8);
    expect(g.stars).toBe(3);
  });

  it("ignores taps while locked; a wrong tap counts against the sentence only", () => {
    const g = new FillGame(stage, seeded(2));
    expect(g.tap(g.answer!).kind).toBe("ignored");
    play(g, 1);
    expect(g.wrongTaps[0]).toBe(1);
    for (let i = 1; i < 8; i++) play(g);
    expect(g.hits).toBe(7);
    expect(g.stars).toBe(3);
  });

  it("glows the answer after the third wrong tap; every game earns at least a star", () => {
    const g = new FillGame(stage, seeded(3));
    g.unlock();
    const wrong = g.choices.filter((c) => c !== g.answer);
    g.tap(wrong[0]);
    g.tap(wrong[1]);
    const r = g.tap(wrong[0]);
    expect(r).toEqual({ kind: "wrong", wrongs: 3, hint: true });
    expect(g.hinting).toBe(true);
    g.tap(g.answer!);
    g.next();
    for (let i = 1; i < 8; i++) play(g, 1);
    expect(g.stars).toBe(1);
  });

  it("carries on a saved game where it stopped", () => {
    const g = new FillGame(stage, seeded(4));
    play(g, 2);
    play(g);
    const s = g.save()!;
    expect(s.index).toBe(2);
    const back = new FillGame(stage, seeded(9), s);
    expect(back.index).toBe(2);
    expect(back.sentences.map((x) => x.id)).toEqual(g.sentences.map((x) => x.id));
    expect(back.wrongTaps.slice(0, 2)).toEqual([2, 0]);
    expect(FillGame.fits({ order: ["x"], index: 0, wrongTaps: [0] }, stage)).toBe(false);
  });
});

describe("Line Up", () => {
  const stage = SENTENCE_STAGES[4]; // 5 cards a sentence

  function build(g: LineUpGame, wrongFirst = 0) {
    g.unlock();
    for (let i = 0; i < wrongFirst; i++) {
      const slot = g.leftmostEmpty;
      const bad = g.cards.find((c) => c.slot === null && c.word !== g.sentence!.cards[slot])!;
      expect(g.tap(bad.id).kind).toBe("wrong");
    }
    while (!g.sentenceDone) {
      const slot = g.leftmostEmpty;
      const c = g.cards.find((x) => x.slot === null && x.word === g.sentence!.cards[slot])!;
      expect(g.tap(c.id).kind).toBe("placed");
    }
    g.next();
  }

  it("plays 5 of the stage's sentences; all clean → 3 stars", () => {
    const g = new LineUpGame(stage, seeded(1));
    expect(g.sentences).toHaveLength(SENTENCE_GAMES.lineup.perGame);
    expect(new Set(g.sentences.map((s) => s.id)).size).toBe(5);
    for (let i = 0; i < 5; i++) build(g);
    expect(g.done).toBe(true);
    expect(g.stars).toBe(3);
  });

  it("stars: 5 clean → 3, 3 or 4 → 2, else 1", () => {
    expect([0, 1, 2, 3, 4, 5].map(lineUpStars)).toEqual([1, 1, 1, 2, 2, 3]);
    const g = new LineUpGame(stage, seeded(2));
    build(g, 1);
    build(g, 1);
    for (let i = 2; i < 5; i++) build(g);
    expect(g.cleanSentences).toBe(3);
    expect(g.stars).toBe(2);
  });

  it("deals the cards out of order", () => {
    for (let seed = 1; seed < 100; seed++)
      for (const s of SENTENCES) expect(dealCards(s, seeded(seed)).map((c) => c.word).join(" "), s.id).not.toBe(s.cards.join(" "));
  });

  it("a drop on a slot needing another word is wrong; on a filled slot it's nothing; the hint glows after three", () => {
    const g = new LineUpGame(stage, seeded(5));
    g.unlock();
    const s = g.sentence!;
    const last = s.cards.length - 1;
    const first = g.cards.find((c) => c.word === s.cards[0])!;
    expect(g.drop(first.id, last).kind).toBe("wrong");
    const lastCard = g.cards.find((c) => c.word === s.cards[last])!;
    expect(g.drop(lastCard.id, last)).toEqual({ kind: "placed", slot: last, done: false });
    expect(g.drop(first.id, last).kind).toBe("ignored");
    g.drop(first.id, 1);
    expect(g.tap(first.id).kind).toBe("placed"); // the leftmost empty slot is 0
    const bad = g.cards.find((c) => c.slot === null && c.word !== s.cards[1])!;
    expect(g.tap(bad.id)).toEqual({ kind: "wrong", wrongs: 3, hint: true });
    expect(g.cards.find((c) => c.id === g.hintCard)!.word).toBe(s.cards[1]);
  });

  it("takes any right order: the place phrase first or the thing first", () => {
    const st = sentenceStageById("7")!;
    const g = new LineUpGame(st, seeded(3));
    g.unlock();
    const s = g.sentence!;
    const other = s.orders![0];
    for (const w of other) {
      const c = g.cards.find((x) => x.slot === null && x.word === w)!;
      expect(g.tap(c.id).kind, w).toBe("placed");
    }
    expect(g.sentenceDone).toBe(true);
    expect(g.builtOrder).toBe(1);
    expect(g.wrongCards[0]).toBe(0);
  });

  it("once a card picks an order, a card from another order is wrong", () => {
    const g = new LineUpGame(sentenceStageById("7")!, seeded(4));
    g.unlock();
    const s = g.sentence!;
    const first = (w: string) => g.cards.find((x) => x.slot === null && x.word === w)!;
    expect(g.tap(first(s.cards[0]).id).kind).toBe("placed"); // e.g. き: the place first
    // The thing's own word (とり) can't come second now, though another order starts with it.
    expect(g.tap(first(s.orders![0][0]).id).kind).toBe("wrong");
    expect(g.fits(first(s.cards[1]).id)).toBe(true);
    g.tap(first(s.orders![0][0]).id);
    g.tap(first(s.orders![0][0]).id);
    expect(g.cards.find((c) => c.id === g.hintCard)!.word).toBe(s.cards[1]);
  });

  it("carries on a saved game", () => {
    const g = new LineUpGame(stage, seeded(6));
    build(g, 2);
    const save = g.save()!;
    const back = new LineUpGame(stage, seeded(7), save);
    expect(back.index).toBe(1);
    expect(back.sentences.map((s) => s.id)).toEqual(g.sentences.map((s) => s.id));
    expect(back.wrongCards[0]).toBe(2);
  });
});
