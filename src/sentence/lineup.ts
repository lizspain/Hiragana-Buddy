// Line Up: one game's rules, no DOM (docs/SENTENCE-GAMES.md "Game 2").
//
// A game is 5 of a stage's sentences, in a shuffled order. Each deals its
// cards, shuffled, under a row of empty slots. A tap sends a card to the
// leftmost empty slot; a drag offers it to the slot it was dropped on. It
// stays only if its word is that slot's word in a right order that also fits
// the cards already placed (a sentence may list other right orders; cards
// with the same word are interchangeable). A wrong card counts against the sentence, never the game;
// at three, the card for the leftmost empty slot glows. A clean sentence has
// no wrong card. Stars: 5 clean → 3, 3+ → 2, else 1. Input is locked while
// the sentence is said; a touch then is ignored and not counted. The API
// matches Look & Write's VocabGame, so the screens work the same way.

import { HINT_AFTER_WRONG } from "../match/config";
import { shuffle } from "../match/game";
import { rightOrders, SENTENCE_GAMES, type Sentence, type SentenceStage } from "./sentences";

export interface LineUpCard {
  id: number;
  word: string;
  slot: number | null;
}

export interface LineUpSave {
  order: string[];
  index: number;
  wrongCards: number[];
}

export type LineUpPlace = { kind: "ignored" } | { kind: "wrong"; wrongs: number; hint: boolean } | { kind: "placed"; slot: number; done: boolean };

/** Stars for clean sentences out of 5 (Liz's draft, Dec 5): 5 → 3, 3+ → 2, else 1. */
export const lineUpStars = (clean: number): 1 | 2 | 3 => (clean >= 5 ? 3 : clean >= 3 ? 2 : 1);

/** A sentence's cards, shuffled; never left in a right order when they can be moved. */
export function dealCards(s: Sentence, rand: () => number = Math.random): LineUpCard[] {
  const right = new Set(rightOrders(s).map((o) => o.join(" ")));
  const inOrder = (xs: string[]) => right.has(xs.join(" "));
  let words = shuffle(s.cards, rand);
  for (let n = 0; n < 8 && inOrder(words) && new Set(s.cards).size > 1; n++) words = shuffle(s.cards, rand);
  if (inOrder(words) && new Set(s.cards).size > 1) words = [...words.slice(1), words[0]];
  return words.map((word, id) => ({ id, word, slot: null }));
}

export class LineUpGame {
  readonly sentences: readonly Sentence[];
  index = 0;
  cards: LineUpCard[] = [];
  readonly wrongCards: number[];
  private locked = true;
  private readonly rand: () => number;

  constructor(stage: SentenceStage, rand: () => number = Math.random, saved?: LineUpSave) {
    this.rand = rand;
    const ok = saved && LineUpGame.fits(saved, stage);
    this.sentences = ok
      ? saved!.order.map((id) => stage.sentences.find((s) => s.id === id)!)
      : shuffle(stage.sentences, rand).slice(0, SENTENCE_GAMES.lineup.perGame);
    this.wrongCards = ok ? [...saved!.wrongCards] : this.sentences.map(() => 0);
    if (ok) this.index = saved!.index;
    this.deal();
  }

  static fits(s: LineUpSave, stage: SentenceStage): boolean {
    const ids = new Set(stage.sentences.map((x) => x.id));
    const n = Math.min(SENTENCE_GAMES.lineup.perGame, ids.size);
    return (
      !!s &&
      Array.isArray(s.order) &&
      s.order.length === n &&
      new Set(s.order).size === n &&
      s.order.every((id) => ids.has(id)) &&
      Number.isInteger(s.index) &&
      s.index >= 0 &&
      s.index < n &&
      Array.isArray(s.wrongCards) &&
      s.wrongCards.length === n &&
      s.wrongCards.every((x) => Number.isInteger(x) && x >= 0)
    );
  }

  save(): LineUpSave | undefined {
    const index = this.sentenceDone ? this.index + 1 : this.index;
    if (index >= this.sentences.length) return undefined;
    return { order: this.sentences.map((s) => s.id), index, wrongCards: [...this.wrongCards] };
  }

  get sentence(): Sentence | undefined {
    return this.sentences[this.index];
  }
  get done(): boolean {
    return this.index >= this.sentences.length;
  }
  get isLocked(): boolean {
    return this.locked || this.done;
  }
  get slots(): (number | null)[] {
    const out: (number | null)[] = this.sentence ? this.sentence.cards.map(() => null) : [];
    for (const c of this.cards) if (c.slot !== null) out[c.slot] = c.id;
    return out;
  }
  get leftmostEmpty(): number {
    return this.slots.indexOf(null);
  }
  get sentenceDone(): boolean {
    return !!this.sentence && this.leftmostEmpty < 0;
  }
  get cleanSentences(): number {
    return this.wrongCards.slice(0, this.index).filter((n) => n === 0).length;
  }
  get stars(): 1 | 2 | 3 {
    return lineUpStars(Math.round((this.cleanSentences * SENTENCE_GAMES.lineup.perGame) / this.sentences.length));
  }
  /** The right orders that agree with every card placed so far (indexes into rightOrders). */
  get openOrders(): number[] {
    const slots = this.slots;
    const word = (id: number) => this.cards.find((c) => c.id === id)!.word;
    return rightOrders(this.sentence!)
      .map((o, i) => ({ o, i }))
      .filter(({ o }) => slots.every((id, n) => id === null || word(id) === o[n]))
      .map(({ i }) => i);
  }
  /** Which right order the finished row is (for saying it as built). */
  get builtOrder(): number {
    return this.sentenceDone ? this.openOrders[0] ?? 0 : 0;
  }
  /** May a card with this word go in this slot: some right order still open puts it there. */
  private wordFits(word: string, slot: number): boolean {
    const orders = rightOrders(this.sentence!);
    return this.openOrders.some((i) => orders[i][slot] === word);
  }
  /** The card that glows after the third wrong one: one that fits the leftmost empty slot. */
  get hintCard(): number | null {
    if (this.done || this.wrongCards[this.index] < HINT_AFTER_WRONG) return null;
    const slot = this.leftmostEmpty;
    if (slot < 0) return null;
    return this.cards.find((c) => c.slot === null && this.wordFits(c.word, slot))?.id ?? null;
  }

  lock(): void {
    this.locked = true;
  }
  unlock(): void {
    this.locked = false;
  }

  fits(cardId: number, slot: number = this.leftmostEmpty): boolean {
    const c = this.cards.find((x) => x.id === cardId);
    return !this.isLocked && !!c && c.slot === null && slot >= 0 && this.slots[slot] === null && this.wordFits(c.word, slot);
  }

  tap(cardId: number): LineUpPlace {
    return this.place(cardId, this.leftmostEmpty);
  }

  drop(cardId: number, slot: number): LineUpPlace {
    if (this.slots[slot] !== null && this.slots[slot] !== undefined) return { kind: "ignored" };
    return this.place(cardId, slot);
  }

  private place(cardId: number, slot: number): LineUpPlace {
    const c = this.cards.find((x) => x.id === cardId);
    if (this.isLocked || !c || c.slot !== null || slot < 0 || slot >= this.sentence!.cards.length) return { kind: "ignored" };
    if (!this.wordFits(c.word, slot)) {
      const wrongs = ++this.wrongCards[this.index];
      return { kind: "wrong", wrongs, hint: wrongs >= HINT_AFTER_WRONG };
    }
    c.slot = slot;
    const done = this.sentenceDone;
    if (done) this.locked = true;
    return { kind: "placed", slot, done };
  }

  next(): boolean {
    if (!this.sentenceDone) return !this.done;
    this.index++;
    this.locked = true;
    this.deal();
    return !this.done;
  }

  private deal() {
    this.cards = this.sentence ? dealCards(this.sentence, this.rand) : [];
  }
}
