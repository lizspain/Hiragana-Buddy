import { describe, expect, it } from "vitest";
import { buildStages, opensAfter, setKana, stageById, validateWords, VOCAB_STAGES, VOCAB_WORDS, type VocabWord } from "./stages";

const word = (over: Partial<VocabWord>): VocabWord => ({
  id: "x",
  kana: ["か"],
  meaning: "x",
  set: 1,
  stage: "1A",
  order: 1,
  senses: [{ picture: "x.svg", clip: "x.mp3" }],
  ...over,
});

describe("the word list", () => {
  it("passes the validator", () => {
    expect(validateWords(VOCAB_WORDS)).toEqual([]);
  });

  it("has four class stages, four theme stages and six newsletter stages, in path order, in worksheet order", () => {
    expect(VOCAB_STAGES.map((s) => s.id)).toEqual(["1A", "1B", "2A", "2B", "colours", "shapes", "animals", "numbers", "body", "food", "sizes", "fall", "friends", "winter"]);
    expect(VOCAB_STAGES.map((s) => s.kind)).toEqual([
      ...["class", "class", "class", "class"],
      ...["theme", "theme", "theme", "theme"],
      ...["newsletter", "newsletter", "newsletter", "newsletter", "newsletter", "newsletter"],
    ]);
    expect(VOCAB_STAGES.map((s) => s.words.length)).toEqual([8, 8, 8, 8, 9, 8, 8, 10, 8, 10, 8, 8, 9, 9]);
    expect(VOCAB_STAGES[0].words.map((w) => w.kana.join(""))).toEqual(["て", "き", "め", "か", "くつ", "つき", "かた", "たつ"]);
    expect(VOCAB_STAGES[1].words.map((w) => w.kana.join(""))).toEqual(["みみ", "つみき", "かみ", "かき", "かめ", "みて", "つきみ", "つめ"]);
    expect(VOCAB_STAGES[2].words.map((w) => w.kana.join(""))).toEqual(["は", "あし", "さめ", "うし", "うま", "くま", "うた", "あめ"]);
    expect(VOCAB_STAGES[3].words.map((w) => w.kana.join(""))).toEqual(["うみ", "しか", "とまと", "こま", "はし", "はさみ", "かさ", "した"]);
    expect(VOCAB_STAGES[4].words.map((w) => w.kana.join(""))).toEqual(["あか", "ちゃいろ", "きいろ", "みどり", "あお", "むらさき", "くろ", "しろ", "おれんじ"]);
    expect(VOCAB_STAGES[5].words.map((w) => w.kana.join(""))).toEqual(["まる", "しかく", "さんかく", "ほし", "せん", "はこ", "たま", "わ"]);
    expect(VOCAB_STAGES[6].words.map((w) => w.kana.join(""))).toEqual(["いぬ", "ねこ", "とり", "うさぎ", "ぞう", "さる", "さかな", "ぶた"]);
    expect(VOCAB_STAGES[7].words.map((w) => w.kana.join(""))).toEqual(["いち", "に", "さん", "し", "ご", "ろく", "しち", "はち", "きゅう", "じゅう"]);
    expect(stageById("numbers")!.words.find((w) => w.id === "kyuu")!.kana).toEqual(["きゅ", "う"]); // one tile per sound
    expect(VOCAB_STAGES.filter((s) => s.kind === "theme").every((s) => s.branch === "2B")).toBe(true);
    const word = (id: string) => stageById(id)!.words.map((w) => w.kana.join(""));
    expect(word("body")).toEqual(["あたま", "かお", "ひざ", "くち", "はな", "おかあさん", "おとうさん", "あかちゃん"]);
    expect(word("food")).toEqual(["りんご", "みかん", "なし", "いちご", "もも", "きゅうり", "じゃがいも", "たまねぎ", "にんじん", "おべんとう"]);
    expect(word("sizes")).toEqual(["おおきい", "ちいさい", "おもい", "かるい", "ながしかく", "まえ", "うしろ", "うえ"]);
    expect(word("fall")).toEqual(["あき", "はっぱ", "えだ", "みき", "ねっこ", "どんぐり", "だんご", "みず"]);
    expect(word("friends")).toEqual(["たぬき", "きつね", "たこ", "おに", "ちず", "のり", "すき", "きらい", "いたい"]);
    // The winter newsletter (Dec 31 2026), short words first. なな, に and あめ are on it too but already in the game (seven is しち here).
    expect(word("winter")).toEqual(["え", "ゆき", "はれ", "かぜ", "らくだ", "がっこう", "ひしがた", "だいけい", "ろっかっけい"]);
    // A small っ rides on the tile of the kana before it (Liz, Dec 31 2026): ろっかっけい is 4 tiles, not 6.
    expect(stageById("winter")!.words.find((w) => w.id === "rokkakkei")!.kana).toEqual(["ろっ", "かっ", "け", "い"]);
    expect(stageById("winter")!.words.find((w) => w.id === "gakkou")!.kana).toEqual(["がっ", "こ", "う"]);
    // The Fall stage's っ words follow (Liz, Dec 31 2026).
    expect(stageById("fall")!.words.find((w) => w.id === "happa")!.kana).toEqual(["はっ", "ぱ"]);
    expect(stageById("fall")!.words.find((w) => w.id === "nekko")!.kana).toEqual(["ねっ", "こ"]);
    // Small kana are their own tiles here, as in ちゃいろ: あかちゃん shows 6 tiles.
    expect(stageById("body")!.words.find((w) => w.id === "akachan")!.kana).toEqual(["あ", "か", "ち", "ゃ", "ん"]);
  });

  it("repeats no word already in the game in the newsletter stages", () => {
    const earlier = VOCAB_WORDS.filter((w) => w.kind !== "newsletter").map((w) => w.kana.join(""));
    expect(VOCAB_WORDS.filter((w) => w.kind === "newsletter" && earlier.includes(w.kana.join(""))).map((w) => w.id)).toEqual([]);
  });

  it("opens the newsletter stages one after another along the main path, from 2B", () => {
    const after = (id: string) => opensAfter(VOCAB_STAGES, id);
    expect(["body", "food", "sizes", "fall", "friends", "winter"].map(after)).toEqual(["2B", "body", "food", "sizes", "fall", "friends"]);
    expect(after("2A")).toBe("1B");
    expect(after("numbers")).toBe("2B");
  });

  it("gives はし and たこ two pictures and every other word one: 121 in all", () => {
    const senses = (id: string) => VOCAB_WORDS.find((w) => w.id === id)!.senses;
    expect(senses("hashi").map((s) => s.picture)).toEqual(["hashi-bridge.webp", "hashi-chopsticks.webp"]);
    expect(senses("tako").map((s) => [s.meaning, s.picture])).toEqual([
      ["octopus", "tako-octopus.webp"],
      ["kite", "tako-kite.webp"],
    ]);
    expect(VOCAB_WORDS.filter((w) => w.id !== "hashi" && w.id !== "tako").every((w) => w.senses.length === 1)).toBe(true);
    expect(VOCAB_WORDS.flatMap((w) => w.senses).length).toBe(121); // 33 class + 35 theme + 53 newsletter
  });

  it("sets the pitch by hand for the words whose meaning depends on it", () => {
    const accent = (id: string) => VOCAB_WORDS.find((w) => w.id === id)!.senses.map((s) => s.accent);
    expect(accent("hashi")).toEqual([2, 1]); // bridge low-high, chopsticks high-low
    expect(accent("ame")).toEqual([1]); // rain high-low
    expect(accent("kaki")).toEqual([2]); // persimmon low-high
    expect(accent("shita")).toEqual([2]); // down low-high
  });

  it("uses each stage's own class set for the extra tile; a theme stage, its own words' kana", () => {
    expect(VOCAB_STAGES.slice(0, 4).map((s) => s.setKana.join(""))).toEqual(["かてくみきつため", "かてくみきつため", "しまうはあこさと", "しまうはあこさと"]);
    expect(stageById("colours")!.setKana.join("")).toBe("あかちゃいろきみどりおむらさくしれんじ");
    for (const s of VOCAB_STAGES.filter((x) => x.kind === "theme")) for (const w of s.words) expect(s.setKana.some((k) => !w.kana.includes(k))).toBe(true);
  });
});

describe("the validator", () => {
  const stage = (ws: VocabWord[]) => ws.map((w, i) => ({ ...w, id: `${w.id}${i}`, order: i + 1, senses: [{ picture: `${i}.svg`, clip: `${i}.mp3` }] }));
  const eight = (w: Partial<VocabWord>) => stage(Array.from({ length: 8 }, () => word(w)));

  it("wants 8 words per stage", () => {
    expect(validateWords(eight({}).slice(0, 7))).toEqual(["stage 1A: 7 words (8 needed)"]);
  });

  it("lets theme words have 4 kana and any kana, but not 5", () => {
    const theme = { set: 0, stage: "colours", kind: "theme" as const, branch: "1A" };
    const ws = [...eight({}), ...eight({ ...theme, kana: [..."むらさき"] }).map((w) => ({ ...w, id: `t${w.id}`, senses: [{ picture: `t${w.senses[0].picture}`, clip: `t${w.senses[0].clip}` }] }))];
    expect(validateWords(ws)).toEqual([]);
    ws[8] = { ...ws[8], kana: [..."むらさきいろ"] };
    expect(validateWords(ws)).toContain("tx0: 6 kana (1 to 4 allowed)");
    expect(validateWords(eight({ ...theme, branch: "9Z" }))).toContain("x0: branch 9Z is not a class stage");
  });

  it("wants 1 to 3 kana per word", () => {
    expect(validateWords(eight({ kana: [] }))).toContain("x0: 0 kana (1 to 3 allowed)");
    expect(validateWords(eight({ kana: [..."かかかか"] }))).toContain("x0: 4 kana (1 to 3 allowed)");
  });

  it("allows kana from sets 1..n only", () => {
    expect(validateWords(eight({ kana: ["し"] }))).toContain("x0: し is not in class sets 1 to 1");
    expect(validateWords(eight({ kana: ["く", "ま"], set: 2, stage: "2A" }))).toEqual([]); // set 2 may use set 1 kana
    expect(validateWords(eight({ kana: ["ね"], set: 2, stage: "2A" }))).toContain("x0: ね is not in class sets 1 to 2");
  });

  it("wants single kana; a theme word may join a kana with its small ゃゅょ", () => {
    expect(validateWords(eight({ kana: ["きゃ"] }))).toContain('x0: tile "きゃ" is not one kana');
    const theme = { set: 0, stage: "numbers", kind: "theme" as const, branch: "1A" };
    const ok = [...eight({}), ...eight({ ...theme, kana: ["きゅ", "う"] }).map((w) => ({ ...w, id: `t${w.id}`, senses: [{ picture: `t${w.senses[0].picture}`, clip: `t${w.senses[0].clip}` }] }))];
    expect(validateWords(ok)).toEqual([]);
    for (const bad of ["ゅう", "きう", "きゅう"]) expect(validateWords(eight({ ...theme, kana: [bad] }))).toContain(`x0: tile "${bad}" is not one kana`);
  });

  it("lets a theme stage have 8 to 10 words, a class stage only 8", () => {
    const theme = { set: 0, stage: "numbers", kind: "theme" as const, branch: "1A" };
    const run = (n: number) => [...eight({}), ...stage(Array.from({ length: n }, () => word(theme))).map((w) => ({ ...w, id: `t${w.id}`, senses: [{ picture: `t${w.senses[0].picture}`, clip: `t${w.senses[0].clip}` }] }))];
    expect(validateWords(run(10))).toEqual([]);
    expect(validateWords(run(11))).toContain("stage numbers: 11 words (8 to 10 needed)");
    expect(validateWords(stage(Array.from({ length: 10 }, () => word({}))))).toContain("stage 1A: 10 words (8 needed)");
  });

  it("catches repeated ids and files, and a stage in the wrong set", () => {
    const ws = eight({});
    ws[1] = { ...ws[1], id: ws[0].id, senses: ws[0].senses };
    const bad = validateWords(ws);
    expect(bad).toContain("x0: id used twice");
    expect(bad).toContain("x0: file 0.svg used twice");
    expect(validateWords(eight({ stage: "2A" }))).toContain("x0: stage 2A doesn't belong to set 1");
  });

  it("builds stages sorted by id with words in order", () => {
    const ws = eight({}).reverse();
    expect(buildStages(ws)[0].words.map((w) => w.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(setKana(3)).toEqual([]);
  });
});

describe("the validator, newsletter stages", () => {
  const news = (n: number, kana = [..."おかあさん"]) =>
    Array.from({ length: n }, (_, i): VocabWord => ({
      id: `n${i}`,
      kana,
      meaning: "x",
      set: 0,
      stage: "body",
      kind: "newsletter",
      order: i + 1,
      senses: [{ picture: `n${i}.webp`, clip: `n${i}.mp3` }],
    }));

  it("allows 5 tiles, small kana as their own tiles or a small っ on the tile before it, any kana, and 8 to 10 words", () => {
    expect(validateWords(news(8))).toEqual([]);
    expect(validateWords(news(10, [..."じゃがいも"]))).toEqual([]);
    expect(validateWords(news(9, [..."ちゅうくらい"]))).toContain("n0: 6 kana (1 to 5 allowed)");
    expect(validateWords(news(9, ["ろっ", "かっ", "け", "い"]))).toEqual([]);
    expect(validateWords(news(8, ["っか"]))).toContain('n0: tile "っか" is not one kana');
    // The accent counts sounds, not tiles: ねっこ is 2 tiles and 3 sounds.
    const accented = (accent: number) => news(8, ["ねっ", "こ"]).map((w) => ({ ...w, senses: [{ ...w.senses[0], accent }] }));
    expect(validateWords(accented(3))).toEqual([]);
    expect(validateWords(accented(4))).toContain("n0: accent 4 is outside 1 to 3");
    // Only newsletter words join a っ: a class word may not.
    expect(validateWords([word({ kana: ["かっ"] })])).toContain('x: tile "かっ" is not one kana');
    expect(validateWords(news(11))).toContain("stage body: 11 words (8 to 10 needed)");
    expect(validateWords(news(8, ["じゃ", "が"]))).toContain('n0: tile "じゃ" is not one kana');
  });

  it("keeps them on the main path: set 0, no branch, not a class stage's id", () => {
    const ws = news(8);
    ws[0] = { ...ws[0], branch: "2B" };
    expect(validateWords(ws)).toContain("n0: newsletter stages are on the main path, not a branch");
    expect(validateWords(news(8).map((w) => ({ ...w, stage: "3A" })))).toContain("n0: newsletter stage 3A looks like a class stage");
  });
});
