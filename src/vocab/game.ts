// Look & Write: one game's rules, no DOM (docs/VOCAB-SPELLING-DESIGN.md "How a
// game plays", "Tile rules", "Game logic").
//
// A game is a stage's 8 words in a shuffled order. Each word shows one tile
// per letter (みみ shows two み) plus one extra tile from the stage's own class
// set that is never in the word, shuffled. A tap sends a tile to the leftmost
// empty slot; a drag offers it to the slot it was dropped on. Either way it
// stays only if its kana is that slot's kana, and same-kana tiles are
// interchangeable. A wrong tile counts against the word (never the game); at
// three, the tile for the leftmost empty slot glows. A clean word has no wrong
// tiles. Input is locked while the word is said or the finish plays; a touch
// then is ignored and not counted.

import { isSokuonTile } from "../engine/kana";
import { HINT_AFTER_WRONG, STAR_THRESHOLDS } from "../match/config";
import { shuffle } from "../match/game";
import { WORDS_PER_STAGE, type VocabStage, type VocabWord } from "./stages";

export interface VocabTile {
  /** Stable within a word: the screen's tile buttons carry it. */
  id: number;
  kana: string;
  extra: boolean;
  /** The slot it sits in, or null while it waits below. */
  slot: number | null;
}

/**
 * A game left part way (Liz, Nov 2026): the words in this game's order, how
 * many are finished, and the wrong tiles per word. The current word starts
 * again with fresh tiles, keeping its wrong tiles so far.
 */
export interface VocabSave {
  order: string[];
  index: number;
  wrongTiles: number[];
}

export type PlaceResult =
  | { kind: "ignored" }
  | { kind: "wrong"; wrongs: number; hint: boolean }
  | { kind: "placed"; slot: number; wordDone: boolean };

/**
 * The extra tile for a word: from the stage's set kana, never one in the word.
 * It is never a wide tile (a kana with its small っ), so a row has at most the
 * word's own wide tiles, and never a kana that a wide tile in the word starts
 * with: か is not offered beside かっ (Dec 31 2026).
 */
export function extraKana(word: readonly string[], setKana: readonly string[], rand: () => number = Math.random): string {
  const pool = setKana.filter((k) => !isSokuonTile(k) && !word.some((t) => t[0] === k[0]));
  if (!pool.length) throw new Error(`No extra tile for ${word.join("")}: every set kana is in the word`);
  return pool[Math.floor(rand() * pool.length)];
}

/** A word's tiles: one per letter plus the extra, in a shuffled order. */
export function tilesFor(word: readonly string[], setKana: readonly string[], rand: () => number = Math.random): VocabTile[] {
  const kana = [...word, extraKana(word, setKana, rand)];
  return shuffle(
    kana.map((k, i) => ({ k, extra: i === word.length })),
    rand,
  ).map(({ k, extra }, id) => ({ id, kana: k, extra, slot: null }));
}

/**
 * Stars for `clean` clean words out of `n`: at least 7/8 of them for 3, 5/8 for 2,
 * rounded up (docs/VOCAB-SPELLING-DESIGN.md "Rules for these stages"). 8 words: 7 and 5;
 * 9: 8 and 6; 10: 9 and 7. Every game earns at least 1.
 */
export function starsForWords(clean: number, n: number): 1 | 2 | 3 {
  const need = (k: number) => Math.ceil((k * n) / WORDS_PER_STAGE - 1e-9);
  return clean >= need(STAR_THRESHOLDS.three) ? 3 : clean >= need(STAR_THRESHOLDS.two) ? 2 : 1;
}

export class VocabGame {
  readonly stage: VocabStage;
  /** The stage's words in this game's order. */
  readonly words: readonly VocabWord[];
  index = 0;
  tiles: VocabTile[] = [];
  /** Per word in this game's order. */
  readonly wrongTiles: number[];
  private locked = true;
  private readonly rand: () => number;

  constructor(stage: VocabStage, rand: () => number = Math.random, saved?: VocabSave) {
    this.stage = stage;
    this.rand = rand;
    const order = saved && VocabGame.fits(saved, stage) ? saved.order.map((id) => stage.words.find((w) => w.id === id)!) : null;
    this.words = order ?? shuffle(stage.words, rand);
    this.wrongTiles = order ? [...saved!.wrongTiles] : this.words.map(() => 0);
    if (order) this.index = saved!.index;
    this.deal();
  }

  /** A saved game this stage can carry on: the same words, sane counts. */
  static fits(s: VocabSave, stage: VocabStage): boolean {
    const ids = stage.words.map((w) => w.id);
    return (
      !!s &&
      Array.isArray(s.order) &&
      s.order.length === ids.length &&
      [...s.order].sort().join() === [...ids].sort().join() &&
      Number.isInteger(s.index) &&
      s.index >= 0 &&
      s.index < ids.length &&
      Array.isArray(s.wrongTiles) &&
      s.wrongTiles.length === ids.length &&
      s.wrongTiles.every((n) => Number.isInteger(n) && n >= 0)
    );
  }

  /** What to keep if the child leaves now; undefined once the last word is spelled. */
  save(): VocabSave | undefined {
    const index = this.wordDone ? this.index + 1 : this.index; // a spelled word is finished, even mid-finish
    if (index >= this.words.length) return undefined;
    return { order: this.words.map((w) => w.id), index, wrongTiles: [...this.wrongTiles] };
  }

  get word(): VocabWord | undefined {
    return this.words[this.index];
  }
  get done(): boolean {
    return this.index >= this.words.length;
  }
  get isLocked(): boolean {
    return this.locked || this.done;
  }
  /** What sits in each slot (tile id), left to right. */
  get slots(): (number | null)[] {
    const out: (number | null)[] = this.word ? this.word.kana.map(() => null) : [];
    for (const t of this.tiles) if (t.slot !== null) out[t.slot] = t.id;
    return out;
  }
  get leftmostEmpty(): number {
    return this.slots.indexOf(null);
  }
  get wordDone(): boolean {
    return !!this.word && this.leftmostEmpty < 0;
  }
  /** Clean words so far: finished with no wrong tile. */
  get clean(): boolean[] {
    return this.words.slice(0, this.index).map((_, i) => this.wrongTiles[i] === 0);
  }
  get cleanWords(): number {
    return this.clean.filter(Boolean).length;
  }
  /** Stars: the shared thresholds for 8 words, scaled to the stage's length and rounded up (7/8 and 5/8 clean). */
  get stars() {
    return starsForWords(this.cleanWords, this.words.length);
  }
  /** The tile that glows after the third wrong tile: one that fits the leftmost empty slot. */
  get hintTile(): number | null {
    if (this.done || this.wrongTiles[this.index] < HINT_AFTER_WRONG) return null;
    const slot = this.leftmostEmpty;
    if (slot < 0) return null;
    return this.tiles.find((t) => t.slot === null && t.kana === this.word!.kana[slot])?.id ?? null;
  }

  lock(): void {
    this.locked = true;
  }
  unlock(): void {
    this.locked = false;
  }

  /** Would this tile be taken in this slot (default: the leftmost empty one)? Counts nothing. */
  fits(tileId: number, slot: number = this.leftmostEmpty): boolean {
    const t = this.tiles.find((x) => x.id === tileId);
    return !this.isLocked && !!t && t.slot === null && slot >= 0 && this.slots[slot] === null && t.kana === this.word!.kana[slot];
  }

  /** A tap: the tile goes to the leftmost empty slot if it fits there. */
  tap(tileId: number): PlaceResult {
    return this.place(tileId, this.leftmostEmpty);
  }

  /** A drag released over a slot. Over no slot at all, the screen just slides it back (call nothing). */
  drop(tileId: number, slot: number): PlaceResult {
    if (this.slots[slot] !== null && this.slots[slot] !== undefined) return { kind: "ignored" }; // a filled slot is not a target
    return this.place(tileId, slot);
  }

  private place(tileId: number, slot: number): PlaceResult {
    const t = this.tiles.find((x) => x.id === tileId);
    if (this.isLocked || !t || t.slot !== null || slot < 0 || slot >= this.word!.kana.length) return { kind: "ignored" };
    if (t.kana !== this.word!.kana[slot]) {
      const wrongs = ++this.wrongTiles[this.index];
      return { kind: "wrong", wrongs, hint: wrongs >= HINT_AFTER_WRONG };
    }
    t.slot = slot;
    const wordDone = this.wordDone;
    if (wordDone) this.locked = true; // the finish plays; the next word unlocks
    return { kind: "placed", slot, wordDone };
  }

  /** On to the next word (after the finish has played). Returns false at the end of the game. */
  next(): boolean {
    if (!this.wordDone) return !this.done;
    this.index++;
    this.locked = true;
    this.deal();
    return !this.done;
  }

  private deal() {
    this.tiles = this.word ? tilesFor(this.word.kana, this.stage.setKana, this.rand) : [];
  }
}
