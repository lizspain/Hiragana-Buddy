// Look & Write: the word list and its stages (docs/VOCAB-SPELLING-DESIGN.md
// "Words and stages", "Expansion stages"). Each class set's 16 words become
// two stages of 8, in worksheet order. Theme stages (Colours, Shapes, Animals:
// 8 words; Numbers: 10) follow a class stage on the path: they open together
// when that stage reaches 2 stars. Newsletter stages (Body and family, Food,
// Sizes and places, Fall and the moon, Friends, things and feelings, then the
// winter one, Weather, shapes and school: 8 to 10 words of up to 5 tiles) carry
// the main path on after the class stages, each opening when the one before
// reaches 2 stars. The list is checked when the module loads in
// development and by the unit tests.

import raw from "../../data/vocab-words.json";
import { CLASS_SETS } from "../match/sets";

export interface VocabSense {
  /** Only on words with more than one picture (はし): what this picture is. */
  meaning?: string;
  /** File in public/vocab/. */
  picture: string;
  /** File in public/audio/words/. One-kana words have none shipped: they play their kana's clip. */
  clip: string;
  /** VOICEVOX accent position (1 = high-low; the kana count = low-high), set by hand where pitch decides the meaning. */
  accent?: number;
  pitch?: string;
}

export type StageKind = "class" | "theme" | "newsletter";

export interface VocabWord {
  id: string;
  kana: string[];
  meaning: string;
  /** Class set (1, 2 …); 0 for theme and newsletter words. */
  set: number;
  stage: string;
  /** Theme and newsletter words only (class words leave it out). */
  kind?: "theme" | "newsletter";
  /** Theme words only: the class stage they follow on the path, which opens them. */
  branch?: string;
  order: number;
  /** The word whose picture shows on its stage's stone, where the first word's won't do (Numbers: one block is a speck, ten read well). */
  face?: boolean;
  senses: VocabSense[];
}

export interface VocabStage {
  id: string;
  set: number;
  kind: StageKind;
  /** Theme stages: the class stage they follow on the path (and that opens them). */
  branch?: string;
  /** In worksheet order. */
  words: VocabWord[];
  /** Where the extra tile comes from: the class set's kana, or a theme or newsletter stage's own words' kana. */
  setKana: string[];
}

export const WORDS_PER_STAGE = 8;
/** A theme or newsletter stage may have more (Numbers counts 1 to 10). */
export const MAX_THEME_STAGE_WORDS = 10;
/** おかあさん, じゃがいも and the like (newsletter stages). Counted in tiles: ろっかっけい is 4 (ろっ かっ け い). */
export const MAX_NEWSLETTER_WORD_KANA = 5;
export const MAX_WORD_KANA = 3;
/** ちゃいろ, むらさき and さんかく are too basic to leave out. */
export const MAX_THEME_WORD_KANA = 4;

const JOINING_SMALL = "ゃゅょ";
/** The small っ: it has no sound of its own, so it can ride on the tile of the kana before it. */
const SOKUON = "っ";
const ONE_KANA = /^[ぁ-ゖ]$/;
/**
 * One tile: a kana; or in a theme word a kana joined with its small ゃゅょ (きゅ in きゅう: Liz, Dec 2026);
 * or in a newsletter word a kana joined with the small っ after it (ろっ and かっ in ろっかっけい: Liz, Dec 31 2026).
 */
export const isTile = (k: string, kind?: "theme" | "newsletter"): boolean => {
  if (ONE_KANA.test(k)) return true;
  const joins = kind === "theme" ? JOINING_SMALL : kind === "newsletter" ? SOKUON : "";
  return k.length === 2 && ONE_KANA.test(k[0]) && !(JOINING_SMALL + SOKUON).includes(k[0]) && joins.includes(k[1]);
};

/** Class set n's kana (1-based), from the same cards Listen & Match uses. */
export const setKana = (n: number): string[] => [...(CLASS_SETS[n - 1]?.kana ?? [])];

/** Every way the list breaks the rules; empty when it's good. */
export function validateWords(words: readonly VocabWord[]): string[] {
  const out: string[] = [];
  const ids = new Set<string>();
  const files = new Set<string>();
  const byStage = new Map<string, VocabWord[]>();
  for (const w of words) {
    if (ids.has(w.id)) out.push(`${w.id}: id used twice`);
    ids.add(w.id);
    const theme = w.kind === "theme";
    const news = w.kind === "newsletter";
    const max = theme ? MAX_THEME_WORD_KANA : news ? MAX_NEWSLETTER_WORD_KANA : MAX_WORD_KANA;
    if (w.kana.length < 1 || w.kana.length > max) out.push(`${w.id}: ${w.kana.length} kana (1 to ${max} allowed)`);
    // Sets 1..n: a set 2 word may use set 1 kana, never later ones. Theme words may use any kana.
    const allowed = new Set(Array.from({ length: w.set }, (_, i) => setKana(i + 1)).flat());
    for (const k of w.kana) {
      if (!isTile(k, w.kind)) out.push(`${w.id}: tile "${k}" is not one kana`);
      else if (!theme && !news && !allowed.has(k)) out.push(`${w.id}: ${k} is not in class sets 1 to ${w.set}`);
    }
    if (!w.senses.length) out.push(`${w.id}: no picture`);
    if (w.senses.length > 1 && w.senses.some((s) => !s.meaning)) out.push(`${w.id}: each of its pictures needs a meaning`);
    for (const s of w.senses) {
      // The accent counts sounds, not tiles: ねっ is one tile and two sounds; きゅ one of each.
      const sounds = [...w.kana.join("")].filter((c) => !JOINING_SMALL.includes(c)).length;
      if (s.accent !== undefined && !(Number.isInteger(s.accent) && s.accent >= 1 && s.accent <= sounds))
        out.push(`${w.id}: accent ${s.accent} is outside 1 to ${sounds}`);
      for (const f of [s.picture, s.clip]) {
        if (files.has(f)) out.push(`${w.id}: file ${f} used twice`);
        files.add(f);
      }
    }
    if (theme) {
      if (w.set !== 0) out.push(`${w.id}: theme words have set 0`);
      if (/^\d[A-Z]$/.test(w.stage)) out.push(`${w.id}: theme stage ${w.stage} looks like a class stage`);
      if (!w.branch || !words.some((x) => x.stage === w.branch && x.kind !== "theme")) out.push(`${w.id}: branch ${w.branch} is not a class stage`);
    } else if (news) {
      if (w.set !== 0) out.push(`${w.id}: newsletter words have set 0`);
      if (/^\d[A-Z]$/.test(w.stage)) out.push(`${w.id}: newsletter stage ${w.stage} looks like a class stage`);
      if (w.branch) out.push(`${w.id}: newsletter stages are on the main path, not a branch`);
    } else if (!/^\d[A-Z]$/.test(w.stage) || Number(w.stage[0]) !== w.set) out.push(`${w.id}: stage ${w.stage} doesn't belong to set ${w.set}`);
    byStage.set(w.stage, [...(byStage.get(w.stage) ?? []), w]);
  }
  for (const [stage, ws] of byStage) {
    if (new Set(ws.map((w) => `${w.kind ?? "class"}:${w.branch ?? ""}`)).size > 1) out.push(`stage ${stage}: its words disagree on kind or branch`);
    const most = ws[0].kind ? MAX_THEME_STAGE_WORDS : WORDS_PER_STAGE;
    if (ws.length < WORDS_PER_STAGE || ws.length > most)
      out.push(`stage ${stage}: ${ws.length} words (${most === WORDS_PER_STAGE ? WORDS_PER_STAGE : `${WORDS_PER_STAGE} to ${most}`} needed)`);
    const orders = ws.map((w) => w.order).sort((a, b) => a - b);
    if (orders.some((o, i) => o !== i + 1)) out.push(`stage ${stage}: order should run 1 to ${ws.length}, got ${orders}`);
  }
  return out;
}

/**
 * Stages in path order (1A, 1B, 2A, 2B …), each with its words in worksheet
 * order. Theme stages follow their `branch` class stage, in list order;
 * newsletter stages come last, in list order.
 */
export function buildStages(words: readonly VocabWord[]): VocabStage[] {
  const make = (id: string): VocabStage => {
    const ws = words.filter((w) => w.stage === id).sort((a, b) => a.order - b.order);
    const w0 = ws[0];
    if (w0.kind === "theme") return { id, set: 0, kind: "theme", branch: w0.branch, words: ws, setKana: [...new Set(ws.flatMap((w) => w.kana))] };
    if (w0.kind === "newsletter") return { id, set: 0, kind: "newsletter", words: ws, setKana: [...new Set(ws.flatMap((w) => w.kana))] };
    return { id, set: w0.set, kind: "class", words: ws, setKana: setKana(w0.set) };
  };
  const themes = [...new Set(words.filter((w) => w.kind === "theme").map((w) => w.stage))].map(make);
  const classes = [...new Set(words.filter((w) => !w.kind).map((w) => w.stage))].sort().map(make);
  const news = [...new Set(words.filter((w) => w.kind === "newsletter").map((w) => w.stage))].map(make);
  return [...classes.flatMap((c) => [c, ...themes.filter((t) => t.branch === c.id)]), ...news];
}

/** The stage that must reach 2 stars before this one opens: a theme stage's branch, else the main-path stage (class or newsletter) before. */
export function opensAfter(stages: readonly VocabStage[], id: string): string | null {
  const s = stages.find((x) => x.id === id);
  if (!s) return null;
  if (s.kind === "theme") return s.branch ?? null;
  const main = stages.filter((x) => x.kind !== "theme");
  const i = main.indexOf(s);
  return i > 0 ? main[i - 1].id : null;
}

export const VOCAB_WORDS: readonly VocabWord[] = (raw as { words: VocabWord[] }).words;

if (import.meta.env?.DEV) {
  const bad = validateWords(VOCAB_WORDS);
  if (bad.length) console.error("data/vocab-words.json:\n" + bad.join("\n"));
}

export const VOCAB_STAGES: readonly VocabStage[] = buildStages(VOCAB_WORDS);

/** The picture on a stage's stone: its face word's, else its first word's. */
export const stageFace = (s: VocabStage): VocabSense => (s.words.find((w) => w.face) ?? s.words[0]).senses[0];

export const stageById = (id: string): VocabStage | undefined => VOCAB_STAGES.find((s) => s.id === id);

// ---------- golden stones ----------
//
// Beside each stage's stone sits its golden stone (Liz, Dec 6 2026): the same
// words with no spoken prompt, so the child spells from memory; the word is
// said only once it's spelled, as the confirmation. It has its own stars,
// saved under its own id, and appears once its stage has GOLD_OPENS_AT stars.

const GOLD_PREFIX = "gold:";
/** The golden stone's id for a stage ("1A" → "gold:1A"): its results and saved game use it. */
export const goldId = (stageId: string): string => GOLD_PREFIX + stageId;
export const isGoldId = (id: string): boolean => id.startsWith(GOLD_PREFIX);
/** The stage a stone plays: a golden stone's stage, or the id itself. */
export const baseStageId = (id: string): string => (isGoldId(id) ? id.slice(GOLD_PREFIX.length) : id);
