// On-device storage (IndexedDB via idb-keyval). Nothing ever leaves the device.

import { createStore, get, set } from "idb-keyval";
import type { Pt, Stars } from "./engine/matcher";
import { inkOrDefault } from "./ui/palette";
import type { MatchSave, TapLog } from "./match/game";
import type { VocabSave } from "./vocab/game";
import {
  addMixUps,
  addResult,
  bestStars as bestMatchStars,
  hasPlayed,
  mergeProgress,
  mergeResults,
  type KanaProgress,
  type MatchResult,
} from "./match/progress";
import { addVocabResult, bestVocabStars, mergeVocabResults, type VocabResult } from "./vocab/progress";
import { addGameResult, bestGameStars, mergeGameResults } from "./match/progress";
import type { FillSave } from "./sentence/fill";
import type { LineUpSave } from "./sentence/lineup";
import { hiraganaGoalMet } from "./katakana-unlock";

export interface Settings {
  expandLongVowel: boolean;
  skipPhase1WhenMastered: boolean;
  sound: boolean;
  inkColor: string;
  iosTipShown: boolean;
  /** Grown-ups switch: every Listen & Match stone open (turning it off closes unearned stones; stars are kept). */
  unlockPath: boolean;
  /** Listen & Match's spoken intro has played (it plays on the very first game only). */
  matchIntroDone: boolean;
  /** Grown-ups switch: every Look & Write stage open (turning it off closes unearned stages; stars are kept). */
  vocabUnlockPath: boolean;
  /** Look & Write's practice word has been played (it plays on the very first game only). */
  vocabPracticeDone: boolean;
  /** Grown-ups switch: offer katakana beside hiragana in the chart and the word screen (grades 2–3). */
  katakana: boolean;
  /** Every basic hiragana reached 2 stars, so katakana turned itself on (once: a grown-up may turn it off again). */
  katakanaEarned: boolean;
  /** Katakana just turned itself on: the chart's カタカナ chip glows until it's tapped. */
  katakanaNew: boolean;
  /** Grown-ups switch: the sentence games, Find & Fill and Line Up, on the home screen (grades 2–3). */
  sentenceGames: boolean;
  /** Grown-ups switch: every sentence-game stone open (turning it off closes unearned stones; stars are kept). */
  sentenceUnlockPath: boolean;
}

/** One finished sentence game. `stageId` names the stone: "fill-1", "lineup-3". */
export interface SentenceResult {
  profileId: string;
  stageId: string;
  playedAt: string;
  /** Sentences right first time (Find & Fill) or built with no card sliding back (Line Up). */
  clean: number;
  stars: 1 | 2 | 3;
}

export interface Profile {
  id: string;
  name: string;
  inkColor: string;
  createdAt: string;
}

export interface KanaResult {
  kana: string;
  score: number;
  retries: number;
  /** Every stroke was filled in by the app after "Oops" (the child drew none of it). */
  autoTraced?: boolean;
}

export interface Session {
  at: string;
  score: number;
  stars: Stars;
  perKana: KanaResult[];
  /** Per kana: phase-3 strokes, 16 points each, cell units. */
  drawing: Pt[][][];
}

export interface Item {
  id: string;
  profileId: string;
  kind: "word" | "kana";
  input: string;
  mode: "english" | "romaji" | "japanese" | "chart";
  kana: string[];
  createdAt: string;
  lastPracticedAt: string;
  sessions: Session[];
}

export const MAX_SESSIONS = 20;
const DEFAULT_PROFILE = "p1";

export const DEFAULT_SETTINGS: Settings = {
  expandLongVowel: false,
  katakana: false,
  katakanaEarned: false,
  katakanaNew: false,
  sentenceGames: false,
  sentenceUnlockPath: false,
  skipPhase1WhenMastered: true,
  sound: true,
  inkColor: "#d97706",
  iosTipShown: false,
  unlockPath: false,
  matchIntroDone: false,
  vocabUnlockPath: false,
  vocabPracticeDone: false,
};

const store = createStore("hiragana-buddy", "data");

let settings: Settings = { ...DEFAULT_SETTINGS };
let items: Item[] = [];
let matchResults: MatchResult[] = [];
let kanaProgress: KanaProgress[] = [];
let vocabResults: VocabResult[] = [];
let sentenceResults: SentenceResult[] = [];
type AnySave = MatchSave | VocabSave | FillSave | LineUpSave;
/** Games left part way, one per level: "p1:match:class-1", "p1:vocab:1A", "p1:fill:fill-1". */
let inProgress: Record<string, AnySave> = {};

export async function loadStore(): Promise<void> {
  try {
    const [s, i, mr, kp, vr, ip, sr] = await Promise.all([
      get<Partial<Settings>>("settings", store),
      get<Item[]>("items", store),
      get<MatchResult[]>("matchResults", store),
      get<KanaProgress[]>("kanaProgress", store),
      get<VocabResult[]>("vocabResults", store),
      get<Record<string, AnySave>>("inProgress", store),
      get<SentenceResult[]>("sentenceResults", store),
    ]);
    inProgress = ip && typeof ip === "object" ? ip : {};
    settings = { ...DEFAULT_SETTINGS, ...(s ?? {}) };
    settings.inkColor = inkOrDefault(settings.inkColor); // older saves used colours no longer offered
    items = i ?? [];
    matchResults = mr ?? [];
    kanaProgress = kp ?? [];
    vocabResults = vr ?? [];
    sentenceResults = sr ?? [];
    await unlockKatakana(); // letters written before this rule came in count too
  } catch {
    // Private mode or storage blocked: run with defaults, in memory only.
  }
}

export const getSettings = (): Settings => settings;

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  settings = { ...settings, ...patch };
  await set("settings", settings, store).catch(() => undefined);
}

/** Newest first. */
export const getItems = (): Item[] => [...items].sort((a, b) => b.lastPracticedAt.localeCompare(a.lastPracticedAt));

const itemId = (kind: Item["kind"], kana: string[]) => `${kind}:${kana.join("")}`;

export function findItem(kind: Item["kind"], kana: string[]): Item | undefined {
  return items.find((i) => i.id === itemId(kind, kana));
}

let persistAsked = false;

export async function recordSession(
  kind: Item["kind"],
  kana: string[],
  input: string,
  mode: Item["mode"],
  session: Session,
): Promise<Item> {
  const id = itemId(kind, kana);
  let item = items.find((i) => i.id === id);
  if (!item) {
    item = { id, profileId: DEFAULT_PROFILE, kind, input, mode, kana, createdAt: session.at, lastPracticedAt: session.at, sessions: [] };
    items.push(item);
  }
  item.input = input || item.input;
  item.lastPracticedAt = session.at;
  item.sessions.push(session);
  if (item.sessions.length > MAX_SESSIONS) item.sessions.splice(0, item.sessions.length - MAX_SESSIONS);
  await persistItems();
  await unlockKatakana();
  if (!persistAsked) {
    persistAsked = true;
    void navigator.storage?.persist?.().catch(() => false);
  }
  return item;
}

export async function deleteItem(id: string): Promise<void> {
  items = items.filter((i) => i.id !== id);
  await persistItems();
}

async function persistItems() {
  await set("items", items, store).catch(() => undefined);
}

export const bestStars = (item: Item): number => Math.max(0, ...item.sessions.map((s) => s.stars));

/** A single letter's best stars in the writing game (0 if never written alone). */
const letterStars = (kana: string): number => {
  const item = findItem("kana", [kana]);
  return item ? bestStars(item) : 0;
};

/**
 * Turn katakana on, once, when every basic hiragana has 2 stars (Liz, Dec 6
 * 2026; katakana-unlock.ts). Returns whether it just happened.
 */
export async function unlockKatakana(): Promise<boolean> {
  if (settings.katakanaEarned || !hiraganaGoalMet(letterStars)) return false;
  await saveSettings({ katakanaEarned: true, katakanaNew: !settings.katakana, katakana: true });
  return true;
}

/** A kana counts as mastered after a 3-star phase-3 result in any session. */
export function isMastered(kana: string): boolean {
  return items.some((i) => i.sessions.some((s) => s.perKana.some((p) => p.kana === kana && p.score >= 80)));
}

// ---------- Listen & Match ----------

/** v1 has one built-in profile; every match row carries it so siblings can come later. */
export const currentProfile = (): string => DEFAULT_PROFILE;

/** Save a finished game: its result, and which kana were tapped for which. */
export async function recordMatch(setId: string, hits: number, stars: MatchResult["stars"], taps: readonly TapLog[]): Promise<void> {
  const profileId = currentProfile();
  matchResults = addResult(matchResults, { profileId, setId, playedAt: new Date().toISOString(), hits, stars });
  kanaProgress = addMixUps(kanaProgress, profileId, taps);
  await Promise.all([set("matchResults", matchResults, store), set("kanaProgress", kanaProgress, store)]).catch(() => undefined);
  if (!persistAsked) {
    persistAsked = true;
    void navigator.storage?.persist?.().catch(() => false);
  }
}

export const matchBestStars = (setId: string) => bestMatchStars(matchResults, currentProfile(), setId);
export const matchPlayed = (setId: string) => hasPlayed(matchResults, currentProfile(), setId);
export const getMatchResults = (): readonly MatchResult[] => matchResults;
export const getKanaProgress = (): readonly KanaProgress[] => kanaProgress;

/** Grown-ups: forget every Listen & Match game and mix-up for this profile (the path starts over). */
export async function resetMatchProgress(): Promise<void> {
  const p = currentProfile();
  matchResults = matchResults.filter((r) => r.profileId !== p);
  kanaProgress = kanaProgress.filter((r) => r.profileId !== p);
  inProgress = Object.fromEntries(Object.entries(inProgress).filter(([k]) => !k.startsWith(`${p}:match:`)));
  await Promise.all([set("matchResults", matchResults, store), set("kanaProgress", kanaProgress, store), set("inProgress", inProgress, store)]).catch(() => undefined);
}

// ---------- Look & Write ----------

/** Save a finished game's result (a game left part way is kept apart, in inProgress). */
export async function recordVocab(stageId: string, cleanWords: number, stars: VocabResult["stars"]): Promise<void> {
  vocabResults = addVocabResult(vocabResults, { profileId: currentProfile(), stageId, playedAt: new Date().toISOString(), cleanWords, stars });
  await set("vocabResults", vocabResults, store).catch(() => undefined);
  if (!persistAsked) {
    persistAsked = true;
    void navigator.storage?.persist?.().catch(() => false);
  }
}

export const vocabBestStars = (stageId: string) => bestVocabStars(vocabResults, currentProfile(), stageId);
export const getVocabResults = (): readonly VocabResult[] => vocabResults;

// ---------- the sentence games ----------

export async function recordSentence(stageId: string, clean: number, stars: SentenceResult["stars"]): Promise<void> {
  sentenceResults = addGameResult(sentenceResults, { profileId: currentProfile(), stageId, playedAt: new Date().toISOString(), clean, stars }, "stageId");
  await set("sentenceResults", sentenceResults, store).catch(() => undefined);
  if (!persistAsked) {
    persistAsked = true;
    void navigator.storage?.persist?.().catch(() => false);
  }
}

export const sentenceBestStars = (stageId: string) => bestGameStars(sentenceResults, "stageId", currentProfile(), stageId);
export const getSentenceResults = (): readonly SentenceResult[] => sentenceResults;

// ---------- games left part way ----------
//
// Home leaves a game at once (Liz, Nov 2026); the level picks up where it
// stopped next time. Saved after every change, so closing the app keeps it too.
// A finished game clears its level's save.

type GameName = "match" | "vocab" | "fill" | "lineup";
const progressKey = (game: GameName, id: string) => `${currentProfile()}:${game}:${id}`;

export function getInProgress(game: "match", id: string): MatchSave | undefined;
export function getInProgress(game: "vocab", id: string): VocabSave | undefined;
export function getInProgress(game: "fill", id: string): FillSave | undefined;
export function getInProgress(game: "lineup", id: string): LineUpSave | undefined;
export function getInProgress(game: GameName, id: string): AnySave | undefined {
  return inProgress[progressKey(game, id)];
}

/** Keep (or, given undefined, forget) a level's game in progress. */
export async function saveInProgress(game: GameName, id: string, save: AnySave | undefined): Promise<void> {
  const key = progressKey(game, id);
  if (save) inProgress = { ...inProgress, [key]: save };
  else if (key in inProgress) {
    const { [key]: _, ...rest } = inProgress;
    inProgress = rest;
  } else return;
  await set("inProgress", inProgress, store).catch(() => undefined);
}

// ---------- backup ----------

interface Backup {
  app: "hiragana-buddy";
  /** 2 added Listen & Match (matchResults, kanaProgress), 3 Look & Write (vocabResults), 4 the sentence games (sentenceResults). Older files still restore. */
  version: 1 | 2 | 3 | 4;
  exportedAt: string;
  profiles: Profile[];
  items: Item[];
  settings: Settings;
  matchResults?: MatchResult[];
  kanaProgress?: KanaProgress[];
  vocabResults?: VocabResult[];
  sentenceResults?: SentenceResult[];
}

export function exportBackup(): string {
  const data: Backup = {
    app: "hiragana-buddy",
    version: 4,
    exportedAt: new Date().toISOString(),
    profiles: [{ id: DEFAULT_PROFILE, name: "", inkColor: settings.inkColor, createdAt: items[0]?.createdAt ?? new Date().toISOString() }],
    items,
    settings,
    matchResults,
    kanaProgress,
    vocabResults,
    sentenceResults,
  };
  return JSON.stringify(data);
}

/** Merge a backup into what is on the device. Returns the number of items restored. */
export async function importBackup(json: string): Promise<number> {
  const data = JSON.parse(json) as Partial<Backup>;
  if (data.app !== "hiragana-buddy" || !Array.isArray(data.items)) throw new Error("Not a Hiragana Buddy backup");
  for (const incoming of data.items) {
    if (!incoming?.id || !Array.isArray(incoming.sessions)) continue;
    const existing = items.find((i) => i.id === incoming.id);
    if (!existing) {
      items.push(incoming);
      continue;
    }
    const seen = new Set(existing.sessions.map((s) => s.at));
    existing.sessions.push(...incoming.sessions.filter((s) => !seen.has(s.at)));
    existing.sessions.sort((a, b) => a.at.localeCompare(b.at));
    existing.sessions.splice(0, Math.max(0, existing.sessions.length - MAX_SESSIONS));
    if (incoming.lastPracticedAt > existing.lastPracticedAt) existing.lastPracticedAt = incoming.lastPracticedAt;
  }
  if (data.settings) await saveSettings({ ...data.settings, iosTipShown: settings.iosTipShown });
  matchResults = mergeResults(matchResults, data.matchResults);
  kanaProgress = mergeProgress(kanaProgress, data.kanaProgress);
  vocabResults = mergeVocabResults(vocabResults, data.vocabResults);
  sentenceResults = mergeGameResults(sentenceResults, data.sentenceResults, "stageId");
  await Promise.all([
    set("matchResults", matchResults, store),
    set("kanaProgress", kanaProgress, store),
    set("vocabResults", vocabResults, store),
    set("sentenceResults", sentenceResults, store),
  ]).catch(() => undefined);
  await persistItems();
  return data.items.length;
}
