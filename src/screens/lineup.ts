// Line Up: see a picture, put its word cards in order, then hear the sentence
// (docs/SENTENCE-GAMES.md "Game 2"). The rules live in sentence/lineup.ts;
// this screen draws them and handles taps and drags, as Look & Write does.
//
// Per sentence: the picture arrives and the empty slots wait, all one size.
// The sentence is not said until it is built: hearing it first would read the
// order out (Liz, Dec 2026), so there is no say-it-again button. A tap sends
// a card to the leftmost empty slot; a drag can drop it on any empty slot. A
// right card lands and says its word; a wrong one wiggles with a soft boop
// and slides back. After the third
// wrong card, the card for the leftmost empty slot glows. A finished sentence
// is said whole with its cards lit, the picture bounces, a pebble drops in the
// tray (gold when no card slid back), and the next sentence starts by itself.
// Home leaves at once; the game is kept after every card.

import "../match/match.css";
import "../vocab/vocab.css";
import "../sentence/sentence.css";
import type { Nav, Screen } from "../app";
import { showResults } from "../match/results";
import { boop, clink, pop, preloadKana, preloadSentences, saySentence, stepChime, thunk, twinkle, unlockAudio } from "../ui/audio";
import { pageBurst } from "../ui/burst";
import { preloadDance } from "../ui/dance";
import { h, ICON, iconButton } from "../ui/dom";
import { isHandContact, isRestingTouch, isTapDistance } from "../ui/pen";
import { getInProgress, recordSentence, saveInProgress, sentenceBestStars } from "../store";
import { LineUpGame, type LineUpPlace } from "../sentence/lineup";
import { orderClipId, rightOrders, SENTENCE_STAGES, sentenceStageById, sentenceText, stoneId, type Sentence } from "../sentence/sentences";
import { blankSlot, cardFace, fixLines, flipFrom, flyPebble, logSaid, lookArea, pebbleTray, reducedMotion, restart, sayWordCard, sizeVars, UNDER_TEST } from "./sentence-common";

/** A press that moves this far (px) picks the card up to follow the finger. */
const DRAG_PX = 16;
/** A drop this close to a slot (fraction of its height) still counts as on it. */
const SLOT_REACH = 0.35;
const NEXT_MS = 500;

export function lineUpScreen(nav: Nav, stageId = SENTENCE_STAGES[0].id): Screen {
  const stage = sentenceStageById(stageId) ?? SENTENCE_STAGES[0];
  const id = stoneId("lineup", stage.id);
  const bestBefore = sentenceBestStars(id);
  const saved = getInProgress("lineup", id);
  const game = new LineUpGame(stage, undefined, saved);
  const resumed = !!saved && LineUpGame.fits(saved, stage);
  let recorded = false;
  const keep = () => void saveInProgress("lineup", id, game.save());
  const timers = new Set<number>();
  const later = (fn: () => void, ms: number) => {
    const t = window.setTimeout(() => {
      timers.delete(t);
      fn();
    }, ms);
    timers.add(t);
  };
  const wait = (ms: number) => new Promise<void>((r) => later(r, ms));
  let alive = true;
  let seq = 0;
  const cleanups: (() => void)[] = [];

  // ---------- elements ----------

  const pebbles = pebbleTray(game.sentences.length);
  const { look, speaker, pictures, show } = lookArea();
  // No say-it-again: the sentence is heard only once it is built.
  speaker.hidden = true;
  pictures.disabled = true;
  pictures.removeAttribute("aria-label");
  const slotRow = h("div", { class: "sentence-row slots", "data-testid": "slots" });
  const cardRow = h("div", { class: "choice-row cards", "data-testid": "cards" });
  const stageEl = h("main", { class: "vocab-stage sentence-stage" }, look, slotRow, cardRow);

  const el = h(
    "div",
    { class: "screen vocab sentence lineup", "data-testid": "lineup", "data-state": "prompt", "data-stage": stage.id, "data-index": "0", style: sizeVars(stage.sentences) },
    h("header", { class: "topbar" }, iconButton(ICON.home, "Home", () => nav.home(), "home")),
    h("div", { class: "game-tray-row" }, pebbles.tray),
    stageEl,
  );

  const setState = (s: string) => {
    el.dataset.state = s;
    el.dataset.index = String(game.index);
    if (UNDER_TEST) el.dataset.sentence = game.sentence?.cards.join(" ") ?? "";
  };

  let cardEls = new Map<number, HTMLButtonElement>();
  let slotEls: HTMLElement[] = [];
  let unfix = () => {};
  cleanups.push(() => unfix());

  function deal(s: Sentence) {
    show(s);
    slotEls = s.cards.map((w, i) => blankSlot({ "data-slot": String(i), ...(UNDER_TEST ? { "data-word": w } : {}) }));
    slotRow.replaceChildren(...slotEls);
    unfix();
    // A slot is as wide as the widest word any right order puts there.
    unfix = fixLines(slotRow, slotEls.map((el, i) => ({ el, word: rightOrders(s).map((o) => o[i]) })));
    cardEls = new Map();
    cardRow.replaceChildren(
      ...game.cards.map((c) => {
        const b = h("button", { class: "word-card", "data-card": String(c.id), "data-word": c.word, "data-quiet": "", "aria-label": "Word card" }, cardFace(c.word));
        cardEls.set(c.id, b);
        return b;
      }),
    );
    const glow = game.hintCard;
    if (glow !== null) cardEls.get(glow)?.classList.add("glow");
  }

  // ---------- turns ----------

  /** The cards open for taps (callers wait for the picture to land); nothing is said. */
  function prompt() {
    if (game.done) return;
    seq++;
    game.unlock();
    setState("await");
  }

  // ---------- taps and drags on cards (Look & Write's rules) ----------

  let held: { id: number; card: HTMLButtonElement; x0: number; y0: number; t0: number; dragging: boolean; over: HTMLElement | null } | null = null;

  cardRow.addEventListener("pointerdown", (e) => {
    const card = (e.target as Element).closest<HTMLButtonElement>(".word-card");
    if (!card || isHandContact(e) || (e.pointerType === "mouse" && e.button !== 0)) return;
    // One finger at a time, but a thumb resting on a card gives way to a new touch.
    if (held && (held.dragging || !isRestingTouch(held.t0))) return;
    if (game.isLocked) return;
    held = { id: e.pointerId, card, x0: e.clientX, y0: e.clientY, t0: performance.now(), dragging: false, over: null };
    try {
      card.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic events in tests */
    }
  });

  cardRow.addEventListener("pointermove", (e) => {
    if (!held || e.pointerId !== held.id) return;
    const dx = e.clientX - held.x0;
    const dy = e.clientY - held.y0;
    if (!held.dragging && Math.hypot(dx, dy) < DRAG_PX) return;
    if (!held.dragging) {
      held.dragging = true;
      held.card.classList.remove("wiggle", "sliding-back");
      held.card.classList.add("dragging");
      thunk();
    }
    held.card.style.transform = `translate(${dx}px, ${dy}px) scale(1.06)`;
    const over = slotAt(e.clientX, e.clientY);
    if (over !== held.over) {
      held.over?.classList.remove("over");
      over?.classList.add("over");
      held.over = over;
    }
  });

  cardRow.addEventListener("pointerup", (e) => {
    if (!held || e.pointerId !== held.id) return;
    const h0 = held;
    held = null;
    h0.over?.classList.remove("over");
    const cid = Number(h0.card.dataset.card);
    const slot = h0.dragging ? slotAt(e.clientX, e.clientY) : null;
    if (!slot && isTapDistance(h0.x0, h0.y0, e.clientX, e.clientY)) {
      if (h0.dragging && !game.fits(cid)) return slideBack(h0.card);
      h0.card.classList.remove("dragging");
      return onPlace(h0.card, game.tap(cid));
    }
    if (!slot) return slideBack(h0.card);
    const n = Number(slot.dataset.slot);
    if (!game.fits(cid, n) && !isOver(slot, e.clientX, e.clientY)) return slideBack(h0.card);
    const r = game.drop(cid, n);
    if (r.kind === "ignored") return slideBack(h0.card);
    onPlace(h0.card, r);
  });

  cardRow.addEventListener("pointercancel", (e) => {
    if (!held || e.pointerId !== held.id) return;
    held.over?.classList.remove("over");
    if (held.dragging) slideBack(held.card);
    held = null;
  });

  cardRow.addEventListener("click", (e) => {
    const card = (e.target as Element).closest<HTMLButtonElement>(".word-card");
    if (card && e.detail === 0) onPlace(card, game.tap(Number(card.dataset.card)));
  });

  const isOver = (el: HTMLElement, x: number, y: number) => {
    const r = el.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  };

  function slotAt(x: number, y: number): HTMLElement | null {
    let best: HTMLElement | null = null;
    let bestD = Infinity;
    for (const s of slotEls) {
      if (s.classList.contains("filled")) continue;
      const r = s.getBoundingClientRect();
      const m = r.height * SLOT_REACH;
      if (x < r.left - m || x > r.right + m || y < r.top - m || y > r.bottom + m) continue;
      const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  function slideBack(card: HTMLButtonElement) {
    card.classList.remove("dragging");
    if (reducedMotion() || !card.style.transform) {
      card.style.transform = "";
      return;
    }
    card.classList.add("sliding-back");
    void card.offsetWidth;
    card.style.transform = "";
    later(() => card.classList.remove("sliding-back"), 300);
  }

  function onPlace(card: HTMLButtonElement, r: LineUpPlace) {
    unlockAudio();
    if (r.kind === "ignored") return slideBack(card);
    keep();
    if (r.kind === "wrong") {
      slideBack(card);
      restart(card, "wiggle");
      boop();
      if (r.hint) {
        const glow = game.hintCard;
        for (const [cid, c] of cardEls) c.classList.toggle("glow", cid === glow);
      }
      game.lock();
      setState("wrong");
      later(prompt, 420);
      return;
    }
    placed(card, r.slot, r.done);
  }

  function placed(card: HTMLButtonElement, slot: number, done: boolean) {
    const w = card.dataset.word!;
    const slotEl = slotEls[slot];
    const from = card.getBoundingClientRect();
    card.classList.remove("glow", "wiggle", "dragging");
    card.classList.add("gone");
    card.style.transform = "";
    const landed = h("span", { class: "word-card", "data-word": w }, cardFace(w));
    slotEl.replaceChildren(landed);
    slotEl.classList.add("filled");
    const glow = game.hintCard;
    for (const [cid, c] of cardEls) c.classList.toggle("glow", cid === glow);
    flipFrom(landed, from);
    pop();
    stepChime(slot);
    if (!done) {
      seq++;
      speaker.classList.remove("talking");
      void sayWordCard(w);
      return;
    }
    void finish();
  }

  // ---------- a finished sentence ----------

  async function finish() {
    const my = ++seq;
    const i = game.index;
    const s = game.sentence!;
    const clean = game.wrongCards[i] === 0;
    setState("finish");
    speaker.classList.remove("talking");
    const built = game.builtOrder; // the right order the child chose
    await sayWordCard(rightOrders(s)[built].at(-1)!);
    await wait(250);
    if (!alive || my !== seq) return;
    slotRow.classList.add("saying");
    logSaid(orderClipId(s, built));
    await saySentence(orderClipId(s, built), sentenceText(s, built));
    slotRow.classList.remove("saying");
    if (!alive || my !== seq) return;
    restart(pictures, "bounce");
    if (reducedMotion()) restart(pictures, "glow-fade");
    else cleanups.push(pageBurst(pictures, 1100));
    twinkle();
    await flyPebble(pictures.firstElementChild ?? slotRow, pebbles.slots[i], s, clean, cleanups, () => {
      pebbles.set(i, s, clean);
      clink(clean);
    });
    await wait(NEXT_MS);
    if (!alive || my !== seq) return;
    if (game.next()) {
      deal(game.sentence!);
      later(prompt, 450);
    } else results();
  }

  // ---------- results ----------

  function record() {
    if (recorded) return;
    recorded = true;
    void recordSentence(id, game.cleanSentences, game.stars);
    void saveInProgress("lineup", id, undefined);
  }

  function results() {
    setState("results");
    el.dataset.stars = String(game.stars);
    record();
    showResults({
      screen: el,
      stage: stageEl,
      tray: pebbles.tray,
      stars: game.stars,
      playAgain: () => nav.lineUp(stage.id),
      goOn: () => nav.sentencePath("lineup", { setId: id, before: bestBefore }),
      later,
      cleanups,
    });
  }

  if (resumed) game.sentences.slice(0, game.index).forEach((s, i) => pebbles.set(i, s, game.wrongCards[i] === 0));

  return {
    el,
    mounted() {
      preloadKana(game.sentences.flatMap((s) => s.cards.filter((c) => c.length === 1)));
      preloadSentences(
        game.sentences.map((s) => s.id),
        game.sentences.flatMap((s) => s.cards),
      );
      later(() => void preloadDance(), 1500);
      if (UNDER_TEST) (window as unknown as { sentenceSaid?: string[] }).sentenceSaid = [];
      deal(game.sentence!);
      setState("prompt");
      later(prompt, 600);
    },
    destroy() {
      alive = false;
      seq++;
      if (!recorded && game.sentenceDone && game.index === game.sentences.length - 1) {
        game.next();
        record();
      }
      game.lock();
      timers.forEach(clearTimeout);
      cleanups.forEach((f) => f());
    },
  };
}
