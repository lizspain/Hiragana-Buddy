// Find & Fill: one game's rules, no DOM (docs/SENTENCE-GAMES.md "Game 1").
//
// A game is a stage's 8 sentences in a shuffled order. Each shows its cards
// with one gap and three choice cards. The right card fills the gap; a wrong
// one counts against that sentence (never the game) and, at the third, the
// right card glows. Stars come from sentences right on the first tap, with
// Listen & Match's thresholds. Input is locked while the sentence is said.

import { HINT_AFTER_WRONG } from "../match/config";
import { shuffle } from "../match/game";
import { starsFor } from "../match/scoring";
import type { Sentence, SentenceStage } from "./sentences";

/** A game left part way: the sentence order, how many are done, wrong taps per sentence. */
export interface FillSave {
  order: string[];
  index: number;
  wrongTaps: number[];
}

export type FillTap = { kind: "ignored" } | { kind: "wrong"; wrongs: number; hint: boolean } | { kind: "found"; last: boolean };

export class FillGame {
  readonly sentences: readonly Sentence[];
  index = 0;
  /** This sentence's choice cards, shuffled. */
  choices: string[] = [];
  readonly wrongTaps: number[];
  /** The current sentence's gap is filled (its finish is playing). */
  filled = false;
  private locked = true;
  private readonly rand: () => number;

  constructor(stage: SentenceStage, rand: () => number = Math.random, saved?: FillSave) {
    this.rand = rand;
    const ok = saved && FillGame.fits(saved, stage);
    this.sentences = ok ? saved!.order.map((id) => stage.sentences.find((s) => s.id === id)!) : shuffle(stage.sentences, rand);
    this.wrongTaps = ok ? [...saved!.wrongTaps] : this.sentences.map(() => 0);
    if (ok) this.index = saved!.index;
    this.deal();
  }

  static fits(s: FillSave, stage: SentenceStage): boolean {
    const ids = stage.sentences.map((x) => x.id);
    return (
      !!s &&
      Array.isArray(s.order) &&
      s.order.length === ids.length &&
      [...s.order].sort().join() === [...ids].sort().join() &&
      Number.isInteger(s.index) &&
      s.index >= 0 &&
      s.index < ids.length &&
      Array.isArray(s.wrongTaps) &&
      s.wrongTaps.length === ids.length &&
      s.wrongTaps.every((n) => Number.isInteger(n) && n >= 0)
    );
  }

  save(): FillSave | undefined {
    const index = this.filled ? this.index + 1 : this.index;
    if (index >= this.sentences.length) return undefined;
    return { order: this.sentences.map((s) => s.id), index, wrongTaps: [...this.wrongTaps] };
  }

  get sentence(): Sentence | undefined {
    return this.sentences[this.index];
  }
  get answer(): string | undefined {
    const s = this.sentence;
    return s && s.cards[s.gap];
  }
  get done(): boolean {
    return this.index >= this.sentences.length;
  }
  get isLocked(): boolean {
    return this.locked || this.done || this.filled;
  }
  /** Sentences finished right on the first tap. */
  get hits(): number {
    return this.wrongTaps.slice(0, this.index).filter((n) => n === 0).length;
  }
  /** Stars on Listen & Match's 8-round scale (7+ → 3, 5+ → 2), every game at least 1. */
  get stars(): 1 | 2 | 3 {
    return starsFor(Math.round((this.hits * 8) / this.sentences.length));
  }
  get hinting(): boolean {
    return !this.done && this.wrongTaps[this.index] >= HINT_AFTER_WRONG;
  }

  lock(): void {
    this.locked = true;
  }
  unlock(): void {
    this.locked = false;
  }

  tap(card: string): FillTap {
    if (this.isLocked || !this.choices.includes(card)) return { kind: "ignored" };
    if (card !== this.answer) {
      const wrongs = ++this.wrongTaps[this.index];
      return { kind: "wrong", wrongs, hint: wrongs >= HINT_AFTER_WRONG };
    }
    this.filled = true;
    return { kind: "found", last: this.index === this.sentences.length - 1 };
  }

  /** On to the next sentence once the finish has played. False at the end of the game. */
  next(): boolean {
    if (!this.filled) return !this.done;
    this.index++;
    this.filled = false;
    this.locked = true;
    this.deal();
    return !this.done;
  }

  private deal() {
    this.choices = this.sentence ? shuffle(this.sentence.choices, this.rand) : [];
  }
}
