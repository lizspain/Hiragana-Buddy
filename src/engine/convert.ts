// Word entry → hiragana. One box, no mode switch: each part is looked up in
// the curated English dictionary first, and anything it doesn't know is
// spelled by sound as romaji.

import { kataToHira, normaliseEnglish, type Script } from "./kana";

type Entry = {
  hiragana: string;
  katakana: string;
  display: string;
  japanese?: string;
  /** From the common-words list: the Japanese word only, no sound-spelling. */
  common?: boolean;
};

/** A word from data/ja-common-words.json (only the fields used here). */
export interface CommonWord {
  rank: number;
  kana: string;
  en: string;
  pos: string;
  review?: boolean;
}

/** Word types a child or grown-up would type as one English word. */
const TYPEABLE = new Set(["noun", "verb", "i-adjective", "na-adjective", "adverb", "interjection", "pronoun", "number", "conjunction"]);

/**
 * English keys for a common word: each plain gloss, without "to " (to eat → eat),
 * the article, or a note in brackets. Skipped: glosses with ~, …, or a leading
 * dash, single letters and pairs ("is"), and anything over three words.
 */
export function englishKeys(en: string): string[] {
  return en
    .split(";")
    .map((g) =>
      g
        .replace(/\([^)]*\)/g, "")
        .trim()
        .toLowerCase()
        .replace(/^(to|a|an|the) /, ""),
    )
    .filter((g) => /^[a-z][a-z' ]{2,}$/.test(g) && g.split(" ").length <= 3);
}

/**
 * Add the common-words list to the dictionary as English → Japanese word, for
 * words a person has checked (no `review` flag). The hand-made dictionary and
 * names always win; among common words, the more common one wins (I → わたし).
 */
export function withCommonWords(dict: DictLike, words: CommonWord[]): DictLike {
  const extra: Record<string, Entry> = {};
  for (const w of [...words].sort((a, b) => a.rank - b.rank)) {
    if (w.review || !TYPEABLE.has(w.pos)) continue;
    for (const key of englishKeys(w.en)) {
      if (key in dict.names || key in dict.words || key in extra) continue;
      extra[key] = { display: key, hiragana: "", katakana: "", japanese: w.kana, common: true };
    }
  }
  return { names: dict.names, words: { ...dict.words, ...extra } };
}

export interface DictLike {
  names: Record<string, Entry>;
  words: Record<string, Entry>;
}

export interface Converted {
  hiragana: string;
  /** "english" if every part came from the dictionary, "japanese" for a common word's Japanese word, else "romaji". */
  source: "english" | "romaji" | "japanese";
  /** The everyday Japanese word, when the whole input is one dictionary word (dog → いぬ). */
  japanese?: string;
  /** Parts spelled by sound because the dictionary didn't know them. */
  bySound: string[];
  /** Latin letters romaji couldn't turn into kana (e.g. the y in "brayden"). */
  leftovers: string;
  /**
   * The script the sound-spelling is written in when the Katakana setting is on,
   * as the children's school teaches it: English words and loanwords in katakana
   * (ケーキ, ドッグ), names in hiragana (えま), and anything typed as romaji in
   * hiragana (it could be a name or a Japanese word). The Japanese word (いぬ)
   * is always hiragana.
   */
  script: Script;
  /** The Japanese word is this same sound-spelling (cake → けーき), so there is no second choice. */
  loanword: boolean;
}

const VOWEL = /[aeiou]/;
/** Second letters that make a valid romaji pair with the consonant before them (sh, ch, ts, ky…). */
const PAIRS = new Set(["sh", "ch", "ts", "ky", "gy", "ny", "hy", "by", "py", "my", "ry", "jy", "dy", "fy", "vy"]);

/**
 * Turn an English-ish spelling into romaji WanaKana can read before spelling by sound.
 * WanaKana reads "l" and "x" as small-kana markers (li → ぃ) and drops what it can't
 * convert, so "wally" became わ and "liz" ぃ. Japanese has no L; names use R
 * (Liz → リズ). Also: a y not before a vowel is the vowel i (lily → riri), and a
 * consonant that ends the word or sits in an English cluster gets a vowel the way
 * loanwords do (brayden → buraiden; t/d take o, as in matto).
 * Plain romaji (shi, tsu, kyou, kitte, n) passes through unchanged.
 */
export function soundSpell(part: string): string {
  let s = part
    .toLowerCase()
    .replace(/ph/g, "f")
    .replace(/th/g, "s") // Ethan → esan (no th in Japanese)
    .replace(/c(?!h)(?=[eiy])/g, "s") // Cecil → sesiru
    .replace(/c(?!h)/g, "k") // Lucas → rukasu
    .replace(/q/g, "k")
    .replace(/x/g, "ks") // WanaKana reads x as its small-kana marker
    .replace(/v/g, "b") // Ava → aba, never ゔ
    .replace(/ll/g, "r")
    .replace(/l/g, "r");
  s = s.replace(/y(?![aeiou])/g, "i");
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    const next = s[i + 1] ?? "";
    out += c;
    if (!/[a-z]/.test(c) || VOWEL.test(c) || c === "n") continue;
    const ends = next === "" || next === "-";
    const cluster = /[a-z]/.test(next) && !VOWEL.test(next) && next !== c && !PAIRS.has(c + next);
    if (ends || cluster) out += c === "t" || c === "d" ? "o" : "u";
  }
  return out;
}

const lookup = (dict: DictLike, key: string) => dict.names[key] ?? dict.words[key];

export function convertInput(input: string, dict: DictLike, toHiragana: (romaji: string) => string): Converted {
  const key = normaliseEnglish(input);
  const empty: Converted = { hiragana: "", source: "english", bySound: [], leftovers: "", script: "hiragana", loanword: false };
  if (!key) return empty;

  const whole = lookup(dict, key);
  if (whole?.common) {
    // eat → たべる, television → テレビ: the Japanese word is the only spelling.
    const kana = whole.japanese!;
    return { ...empty, hiragana: kataToHira(kana), source: "japanese", script: /[ァ-ヺ]/.test(kana) ? "katakana" : "hiragana" };
  }
  if (whole) {
    const hiragana = kataToHira(whole.hiragana || whole.katakana);
    const isName = key in dict.names;
    const loanword = !isName && whole.japanese === hiragana;
    return { ...empty, hiragana, japanese: loanword ? undefined : whole.japanese, script: isName ? "hiragana" : "katakana", loanword };
  }

  // "Mary Ann", "Emma neko": dictionary per part, romaji for the rest.
  let hiragana = "";
  let leftovers = "";
  const bySound: string[] = [];
  let allWords = true; // every part an English word (no names, nothing by sound)
  for (const part of key.split(" ")) {
    // "mary-ann" is two names; "ra-men" is romaji with a long vowel (らーめん).
    const pieces = part.split("-").filter(Boolean).map((p) => lookup(dict, p));
    if (pieces.length && pieces.every(Boolean)) {
      hiragana += pieces.map((e) => kataToHira(e!.hiragana || e!.katakana || e!.japanese!)).join("");
      if (part.split("-").some((p) => p in dict.names) || pieces.some((e) => e!.common)) allWords = false;
      continue;
    }
    allWords = false;
    bySound.push(part);
    const kana = toHiragana(soundSpell(part));
    hiragana += kana;
    leftovers += kana.replace(/[^a-z]/gi, "");
  }
  return { hiragana, source: bySound.length ? "romaji" : "english", bySound, leftovers, script: allWords ? "katakana" : "hiragana", loanword: false };
}
