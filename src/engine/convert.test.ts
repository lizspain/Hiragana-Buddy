import { readFileSync } from "node:fs";
import { toHiragana } from "wanakana";
import { describe, expect, it } from "vitest";
import { convertInput, englishKeys, withCommonWords, type CommonWord, type DictLike } from "./convert";

const dict = JSON.parse(readFileSync(new URL("../../data/en-names-words.json", import.meta.url), "utf8")) as DictLike;
const convert = (s: string) => convertInput(s, dict, toHiragana);
const common = JSON.parse(readFileSync(new URL("../../data/ja-common-words.json", import.meta.url), "utf8")).words as CommonWord[];
const full = withCommonWords(dict, common);
const convertFull = (s: string) => convertInput(s, full, toHiragana);

describe("common words in Write a word", () => {
  it("reads plain English glosses as keys", () => {
    expect(englishKeys("to eat")).toEqual(["eat"]);
    expect(englishKeys("car; automobile; vehicle")).toEqual(["car", "automobile", "vehicle"]);
    expect(englishKeys("water (esp. cool or cold)")).toEqual(["water"]);
    expect(englishKeys("(topic marker)")).toEqual([]);
    expect(englishKeys("is; am; are (plain)")).toEqual(["are"]);
    expect(englishKeys("-ical; -ive; -al")).toEqual([]);
  });

  it("gives the Japanese word for a checked common word", () => {
    expect(convertFull("fast")).toMatchObject({ hiragana: "はやい", source: "japanese", script: "hiragana" });
    expect(convertFull("fast").japanese).toBeUndefined(); // one spelling only, no choice chips
    expect(convertFull("Where")).toMatchObject({ hiragana: "どこ", source: "japanese" });
    expect(convertFull("television")).toMatchObject({ hiragana: "てれび", script: "katakana" });
    expect(convertFull("fire").hiragana).toBe("ひ");
  });

  it("keeps the hand-made dictionary and names first", () => {
    expect(convertFull("dog")).toMatchObject({ hiragana: "どっぐ", japanese: "いぬ", source: "english" });
    expect(convertFull("car")).toMatchObject({ hiragana: "かー", japanese: "くるま" });
    expect(convertFull("Emma").hiragana).toBe("えま");
  });

  it("leaves out words still waiting for review, and particles", () => {
    expect(common.find((w) => w.kana === "たべる")?.review).toBe(true);
    expect(convertFull("eat").source).toBe("romaji"); // たべる is flagged: spelled by sound for now
    expect(convertFull("day").source).toBe("romaji"); // ひ (日) is flagged
    expect(Object.values(full.words).some((e) => e.japanese === "を")).toBe(false);
  });

  it("uses a common word inside a longer input", () => {
    expect(convertFull("fast car").hiragana).toBe("はやいかー");
  });
});

describe("convertInput", () => {
  it("uses the dictionary for known names and words, case-insensitively", () => {
    expect(convert("  EMMA ")).toMatchObject({ hiragana: "えま", source: "english", bySound: [] });
    expect(convert("Noah").hiragana).toBe("のあ");
  });

  it("offers the Japanese word for dictionary words", () => {
    expect(convert("dog")).toMatchObject({ hiragana: "どっぐ", japanese: "いぬ", source: "english" });
  });

  it("picks the script as school teaches it: loanwords and English words katakana, names and romaji hiragana", () => {
    expect(convert("cake")).toMatchObject({ hiragana: "けーき", script: "katakana", loanword: true, japanese: undefined });
    expect(convert("ice cream")).toMatchObject({ script: "katakana", loanword: true });
    expect(convert("dog")).toMatchObject({ script: "katakana", loanword: false, japanese: "いぬ" });
    expect(convert("Emma")).toMatchObject({ script: "hiragana", loanword: false });
    expect(convert("mary-ann")).toMatchObject({ script: "hiragana" });
    expect(convert("neko")).toMatchObject({ script: "hiragana" });
    expect(convert("red apple")).toMatchObject({ hiragana: "れっどあっぷる", script: "katakana" });
    expect(convert("Emma cake")).toMatchObject({ script: "hiragana" });
  });

  it("spells unknown input by sound, with no mode switch", () => {
    expect(convert("neko")).toMatchObject({ hiragana: "ねこ", source: "romaji", bySound: ["neko"], leftovers: "" });
    expect(convert("kyouryuu").hiragana).toBe("きょうりゅう");
    expect(convert("ra-men").hiragana).toBe("らーめん");
  });

  it("mixes: dictionary parts plus sound-spelled parts", () => {
    expect(convert("Emma neko")).toMatchObject({ hiragana: "えまねこ", source: "romaji", bySound: ["neko"] });
    expect(convert("Emma Noah")).toMatchObject({ hiragana: "えまのあ", source: "english" });
  });

  it("reads English L as R and never drops syllables", () => {
    expect(convert("Wally").hiragana).toBe("わり");
    expect(convert("Liz").hiragana).toBe("りず");
    expect(convert("Lilo").hiragana).toBe("りろ");
    expect(convert("Lola").hiragana).toBe("ろら");
    expect(convert("Bell").hiragana).toBe("べる");
    expect(convert("Brayden")).toMatchObject({ hiragana: "ぶらいでん", leftovers: "" });
    expect(convert("Matt").hiragana).toBe("まっと"); // マット, as Japanese writes it
    expect(convert("Rex").hiragana).toBe("れくす");
    expect(convert("Vince").hiragana).toBe("びんせ");
    expect(convert("Phil").hiragana).toBe("ふぃる");
  });

  it("leaves plain romaji alone", () => {
    for (const [r, k] of [["shin", "しん"], ["kitte", "きって"], ["tsuki", "つき"], ["kyouryuu", "きょうりゅう"], ["ohayo", "おはよ"], ["rizu", "りず"]])
      expect(convert(r).hiragana).toBe(k);
  });

  it("reports letters that could not become kana", () => {
    expect(convert("rr!").leftovers).not.toBe("");
  });
});
