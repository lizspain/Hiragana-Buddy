import { describe, expect, it } from "vitest";
import { HARD_PAIRS, HOMOPHONES } from "./config";
import type { TapLog } from "./game";
import { addMixUps, addResult, bestStars, currentStone, hasPlayed, MAX_RESULTS, mergeProgress, mergeResults, pathState, topMixUps, type MatchResult } from "./progress";
import { AUTO_SETS, BASIC_KANA, BASIC_KATAKANA, CLASS_SETS, KATAKANA_SETS, PATH_SETS, pathSetById, pathSets, problems, wordSet, wordSetId } from "./sets";
import { kataToHira } from "../engine/kana";

function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const hasPair = (kana: string[], pairs: readonly (readonly [string, string])[]) => pairs.some(([a, b]) => kana.includes(a) && kana.includes(b));

describe("path sets", () => {
  it("are the class sets, then the four auto-filled stones from the plan", () => {
    expect(PATH_SETS.map((s) => s.id)).toEqual(["class-1", "class-2", "auto-3", "auto-4", "auto-5", "auto-6"]);
    expect(AUTO_SETS.map((s) => s.kana.join(""))).toEqual(["いえおけすせそち", "なにぬねのひふへ", "ほむもやゆよらる", "りれろわんあかさ"]);
  });

  it("auto sets pass every rule, treating every kana as filler", () => {
    for (const s of AUTO_SETS) expect(problems(s.kana, s.kana), s.id).toEqual([]);
  });

  it("together cover every basic kana except を (お's twin)", () => {
    const covered = new Set(PATH_SETS.flatMap((s) => s.kana));
    expect(BASIC_KANA).toHaveLength(46);
    expect(BASIC_KANA.filter((k) => !covered.has(k))).toEqual(["を"]);
    expect(CLASS_SETS).toHaveLength(2);
  });
});

describe("katakana sets", () => {
  it("follow the hiragana stones only with the Katakana setting", () => {
    expect(pathSets(false)).toEqual(PATH_SETS);
    expect(pathSets(true).map((s) => s.id)).toEqual([...PATH_SETS.map((s) => s.id), "kata-1", "kata-2", "kata-3", "kata-4", "kata-5", "kata-6", "kata-7"]);
    expect(pathSetById("kata-1")!.kana.join("")).toBe("カテクミキツタメ");
  });

  it("mirror each hiragana stone in katakana, then the look-alikes", () => {
    PATH_SETS.forEach((s, i) => expect(KATAKANA_SETS[i].kana.map(kataToHira)).toEqual(s.kana));
    expect(KATAKANA_SETS[6].kana.join("")).toBe("シツソンワウメヌ");
  });

  it("pass every rule, and the look-alikes bring no hard pair of sounds", () => {
    for (const s of KATAKANA_SETS.slice(0, 6)) expect(problems(s.kana, s.id === "kata-1" || s.id === "kata-2" ? [] : s.kana), s.id).toEqual([]);
    expect(problems(KATAKANA_SETS[6].kana, KATAKANA_SETS[6].kana)).toEqual([]);
  });

  it("cover every basic katakana except ヲ", () => {
    const covered = new Set(KATAKANA_SETS.flatMap((s) => s.kana));
    expect(BASIC_KATAKANA).toHaveLength(46);
    expect(BASIC_KATAKANA.filter((k) => !covered.has(k))).toEqual(["ヲ"]);
  });

  it("refuse a set with one sound in both scripts", () => {
    expect(problems([..."あいうえおかきア"])).toEqual(["has a kana in both scripts (same sound)"]);
  });
});

describe("My word sets", () => {
  it("pad a katakana word with katakana that never clashes", () => {
    for (let seed = 1; seed < 200; seed++) {
      const s = wordSet([..."ネコ"], seeded(seed));
      expect(s.kana.slice(0, 2)).toEqual(["ネ", "コ"]);
      expect(s.filler.every((k) => BASIC_KATAKANA.includes(k)), s.kana.join("")).toBe(true);
      expect(problems(s.kana, s.filler)).toEqual([]);
      expect(s.kana).not.toContain("レ"); // ね/れ is a hard pair
    }
    const cake = wordSet([..."ケーキ"], seeded(1));
    expect(cake.kana.slice(0, 2)).toEqual(["ケ", "キ"]);
    expect(problems(cake.kana, cake.filler)).toEqual([]);
  });

  it("keep one tile per sound when a word mixes scripts", () => {
    const s = wordSet([..."えまエマ"], seeded(2));
    expect(s.kana.slice(0, 2)).toEqual(["え", "ま"]);
    expect(problems(s.kana, s.filler)).toEqual([]);
  });

  it("start with the word's kana and pad to 8 with filler that never clashes", () => {
    for (let seed = 1; seed < 200; seed++) {
      const s = wordSet([..."えま"], seeded(seed));
      expect(s.kana.slice(0, 2)).toEqual(["え", "ま"]);
      expect(s.kana).toHaveLength(8);
      expect(problems(s.kana, s.filler)).toEqual([]);
      expect(hasPair(s.kana, HARD_PAIRS)).toBe(false);
      expect(s.filler.every((k) => BASIC_KANA.includes(k))).toBe(true);
    }
  });

  it("skip small kana and ー, and keep a hard pair the word brings", () => {
    const s = wordSet([..."しゃーろっと"], seeded(3));
    expect(s.kana.slice(0, 3)).toEqual(["し", "ろ", "と"]);
    expect(s.id).toBe("word:しゃーろっと");
    expect(s.id).toBe(wordSetId([..."しゃーろっと"]));
    const shichi = wordSet([..."しち"], seeded(4));
    expect(shichi.kana.slice(0, 2)).toEqual(["し", "ち"]);
    expect(problems(shichi.kana, shichi.filler)).toEqual([]);
  });

  it("filler never sounds like a kana in the word", () => {
    for (let seed = 1; seed < 200; seed++) {
      const s = wordSet([..."おじ"], seeded(seed));
      expect(hasPair(s.kana, HOMOPHONES)).toBe(false);
      expect(s.kana).not.toContain("を");
      expect(s.kana).not.toContain("ぢ");
    }
  });

  it("a long word gives only its first 8 different kana and no filler", () => {
    const s = wordSet([..."あいうえおかきくけこ"]);
    expect(s.kana.join("")).toBe("あいうえおかきく");
    expect(s.filler).toEqual([]);
    expect(wordSet([..."ばななばなな"], seeded(1)).kana.slice(0, 2)).toEqual(["ば", "な"]);
  });

  it("drops a homophone twin inside the word itself", () => {
    expect(wordSet([..."おを"], seeded(1)).kana.filter((k) => k === "お" || k === "を")).toEqual(["お"]);
  });
});

const row = (setId: string, stars: 1 | 2 | 3, playedAt: string, profileId = "p1"): MatchResult => ({ profileId, setId, stars, hits: stars * 2, playedAt });

describe("results", () => {
  it("best stars and played, per profile and set", () => {
    const rows = [row("class-1", 1, "2026-11-01"), row("class-1", 3, "2026-11-02"), row("class-1", 2, "2026-11-03"), row("class-2", 2, "2026-11-01", "p2")];
    expect(bestStars(rows, "p1", "class-1")).toBe(3);
    expect(bestStars(rows, "p1", "class-2")).toBe(0);
    expect(bestStars(rows, "p2", "class-2")).toBe(2);
    expect(hasPlayed(rows, "p1", "class-1")).toBe(true);
    expect(hasPlayed(rows, "p1", "auto-3")).toBe(false);
  });

  it("past the cap the oldest rows go, but never a set's best", () => {
    let rows: MatchResult[] = [row("class-1", 3, "2000-01-01T00:00:00Z")];
    for (let i = 0; i < MAX_RESULTS + 10; i++) rows = addResult(rows, row("class-1", 1, new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString()));
    expect(rows).toHaveLength(MAX_RESULTS);
    expect(bestStars(rows, "p1", "class-1")).toBe(3);
  });

  it("merging a backup is safe to repeat and skips junk", () => {
    const mine = [row("class-1", 2, "2026-11-01")];
    const incoming = [row("class-1", 2, "2026-11-01"), row("class-2", 3, "2026-11-02"), { junk: true }, row("x", 0 as 1, "2026-11-03")];
    const once = mergeResults(mine, incoming);
    expect(once.map((r) => r.setId)).toEqual(["class-1", "class-2"]);
    expect(mergeResults(once, incoming)).toEqual(once);
    expect(mergeResults(mine, undefined)).toBe(mine);
  });
});

const tap = (kana: string, target: string): TapLog => ({ round: 0, kana, target, tilesLeft: 8, t: 0 });

describe("mix-ups", () => {
  it("count each wrong tap against the kana that was asked for", () => {
    let p = addMixUps([], "p1", [tap("ち", "し"), tap("ち", "し"), tap("し", "し"), tap("つ", "す")]);
    p = addMixUps(p, "p1", [tap("し", "ち")]);
    expect(p.find((x) => x.kana === "し")!.mixedUpWith).toEqual({ ち: 2 });
    expect(p.find((x) => x.kana === "ち")!.mixedUpWith).toEqual({ し: 1 });
    // し/ち both ways = 3; す/つ once is below the "most often" bar of 2.
    expect(topMixUps(p, "p1")).toEqual([{ heard: "し", tapped: "ち", count: 3 }]);
    expect(topMixUps(p, "p2")).toEqual([]);
  });

  it("merging keeps the larger count, so restoring twice changes nothing", () => {
    const mine = addMixUps([], "p1", [tap("ち", "し")]);
    const backup = addMixUps([], "p1", [tap("ち", "し"), tap("ち", "し"), tap("め", "ぬ")]);
    const once = mergeProgress(mine, backup);
    expect(once.find((x) => x.kana === "し")!.mixedUpWith).toEqual({ ち: 2 });
    expect(once.find((x) => x.kana === "ぬ")!.mixedUpWith).toEqual({ め: 1 });
    expect(mergeProgress(once, backup)).toEqual(once);
  });
});

describe("the set path", () => {
  const ids = ["class-1", "class-2", "auto-3", "auto-4"];
  const bests = (b: Record<string, 0 | 1 | 2 | 3>) => (id: string) => b[id] ?? 0;

  it("opens only the first stone at the start, with the mascot on it", () => {
    const s = pathState(ids, bests({}));
    expect(s.map((x) => x.open)).toEqual([true, false, false, false]);
    expect(currentStone(s)).toBe(0);
  });

  it("opens the next stone at 2 stars", () => {
    expect(pathState(ids, bests({ "class-1": 1 })).map((x) => x.open)).toEqual([true, false, false, false]);
    expect(pathState(ids, bests({ "class-1": 3 })).map((x) => x.open)).toEqual([true, true, false, false]);
    const s = pathState(ids, bests({ "class-1": 2, "class-2": 1 }));
    expect(s.map((x) => x.open)).toEqual([true, true, false, false]);
    expect(currentStone(s)).toBe(1);
  });

  it("the grown-ups switch opens every stone; the mascot still waits at the first unfinished one", () => {
    const s = pathState(ids, bests({ "class-1": 2 }), true);
    expect(s.every((x) => x.open)).toBe(true);
    expect(currentStone(s)).toBe(1);
  });

  it("with every stone at 2 stars or more the mascot rests on the last", () => {
    const s = pathState(ids, () => 2);
    expect(currentStone(s)).toBe(3);
  });
});
