// Find & Fill: see a picture, hear a sentence with one word missing, tap the
// card that fits (docs/SENTENCE-GAMES.md "Game 1"). The rules live in
// sentence/fill.ts; this screen draws them and handles taps.
//
// Per sentence: the picture arrives, and the sentence is read card by card,
// each card lighting as it's said, with a soft chime at the gap (taps wait).
// The right card flies into the gap and the whole sentence is said; the
// picture bounces, and a pebble drops in the tray (gold when it was the
// first tap). A wrong card wiggles with a soft boop, and nothing is said
// again (the speaker replays it on request); after the third, the right card
// glows. A sentence card says its
// word when tapped. Home leaves at once; the game is kept after every tap.

import "../match/match.css";
import "../vocab/vocab.css";
import "../sentence/sentence.css";
import type { Nav, Screen } from "../app";
import { showResults } from "../match/results";
import { boop, onVoiceTrouble, pop, preloadKana, preloadSentences, saySentence, stepChime, twinkle, unlockAudio, clink } from "../ui/audio";
import { pageBurst } from "../ui/burst";
import { preloadDance } from "../ui/dance";
import { h, ICON, iconButton } from "../ui/dom";
import { isHandContact, isRestingTouch, isTapDistance } from "../ui/pen";
import { getInProgress, recordSentence, saveInProgress, sentenceBestStars } from "../store";
import { FillGame } from "../sentence/fill";
import { SENTENCE_STAGES, sentenceStageById, sentenceText, stoneId, type Sentence } from "../sentence/sentences";
import { blankSlot, cardFace, fixLines, flipFrom, flyPebble, logSaid, lookArea, pebbleTray, reducedMotion, restart, sayWordCard, sizeVars, UNDER_TEST } from "./sentence-common";

const NEXT_MS = 500;

export function fillScreen(nav: Nav, stageId = SENTENCE_STAGES[0].id): Screen {
  const stage = sentenceStageById(stageId) ?? SENTENCE_STAGES[0];
  const id = stoneId("fill", stage.id);
  const bestBefore = sentenceBestStars(id);
  const saved = getInProgress("fill", id);
  const game = new FillGame(stage, undefined, saved);
  const resumed = !!saved && FillGame.fits(saved, stage);
  let recorded = false;
  const keep = () => void saveInProgress("fill", id, game.save());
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
  /** Bumped by every new spoken sequence: an older one stops where it is. */
  let seq = 0;
  const cleanups: (() => void)[] = [];

  // ---------- elements ----------

  const pebbles = pebbleTray(game.sentences.length);
  const { look, speaker, pictures, soundHint, show } = lookArea();
  const sentenceRow = h("div", { class: "sentence-row", "data-testid": "sentence" });
  const choiceRow = h("div", { class: "choice-row", "data-testid": "choices" });
  const stageEl = h("main", { class: "vocab-stage sentence-stage" }, look, sentenceRow, choiceRow);

  const el = h(
    "div",
    { class: "screen vocab sentence fill", "data-testid": "fill", "data-state": "prompt", "data-stage": stage.id, "data-index": "0", style: sizeVars(stage.sentences) },
    h("header", { class: "topbar" }, iconButton(ICON.home, "Home", () => nav.home(), "home")),
    h("div", { class: "game-tray-row" }, pebbles.tray),
    stageEl,
  );

  const setState = (s: string) => {
    el.dataset.state = s;
    el.dataset.index = String(game.index);
    if (UNDER_TEST) el.dataset.answer = game.answer ?? "";
  };

  let cardEls: HTMLElement[] = [];
  let gapEl: HTMLElement = h("span");
  const choiceEls = new Map<string, HTMLButtonElement>();
  let unfix = () => {};
  cleanups.push(() => unfix());

  function deal(s: Sentence) {
    show(s);
    cardEls = s.cards.map((w, i) =>
      i === s.gap
        ? (gapEl = blankSlot({ "data-testid": "gap" }))
        : h("button", { class: "word-card", "data-word": w, "data-quiet": "", "aria-label": "Word" }, cardFace(w)),
    );
    sentenceRow.replaceChildren(...cardEls);
    unfix();
    unfix = fixLines(sentenceRow, cardEls.map((el, i) => ({ el, word: s.cards[i] })));
    choiceEls.clear();
    choiceRow.replaceChildren(
      ...game.choices.map((w) => {
        const b = h("button", { class: "word-card choice", "data-word": w, "data-quiet": "", "aria-label": "Word card" }, cardFace(w));
        choiceEls.set(w, b);
        return b;
      }),
    );
    if (game.hinting) choiceEls.get(game.answer!)?.classList.add("glow");
  }

  // ---------- voice ----------

  /** Read the sentence card by card, the gap a soft chime (taps wait). */
  async function prompt() {
    if (game.done) return;
    const my = ++seq;
    game.lock();
    setState("prompt");
    speaker.classList.add("talking");
    const s = game.sentence!;
    logSaid(`${s.id}:gap`);
    for (let i = 0; i < s.cards.length; i++) {
      if (!alive || my !== seq) return;
      const c = cardEls[i];
      c.classList.add("saying");
      if (i === s.gap) {
        stepChime(0);
        await wait(520);
      } else await sayWordCard(s.cards[i], i === 0);
      c.classList.remove("saying");
      await wait(60);
    }
    if (!alive || my !== seq) return;
    speaker.classList.remove("talking");
    game.unlock();
    setState("await");
  }

  const replay = () => {
    unlockAudio();
    soundHint.classList.remove("show");
    if (["await", "prompt", "wrong"].includes(el.dataset.state!)) void prompt();
  };
  speaker.addEventListener("click", replay);
  pictures.addEventListener("click", replay);
  cleanups.push(onVoiceTrouble(() => soundHint.classList.add("show")));

  // A word in the sentence says itself when tapped (never counted).
  sentenceRow.addEventListener("click", (e) => {
    const c = (e.target as Element).closest<HTMLElement>(".word-card");
    if (!c || el.dataset.state !== "await") return;
    unlockAudio();
    restart(c, "pop");
    void sayWordCard(c.dataset.word!);
  });

  // ---------- taps on choice cards ----------
  //
  // First touch wins (a resting one gives way); a whole-hand contact never counts; a tap lands on
  // release over the card it started on (or near where it landed).

  let down: { id: number; card: HTMLButtonElement; x0: number; y0: number; t0: number } | null = null;
  choiceRow.addEventListener("pointerdown", (e) => {
    const card = (e.target as Element).closest<HTMLButtonElement>(".word-card");
    if (!card || isHandContact(e) || (e.pointerType === "mouse" && e.button !== 0)) return;
    // First touch wins, but a thumb resting on a card gives way to a new touch
    // (its own release then counts for nothing).
    if (down && !isRestingTouch(down.t0)) return;
    down = { id: e.pointerId, card, x0: e.clientX, y0: e.clientY, t0: performance.now() };
    try {
      card.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic events in tests */
    }
  });
  choiceRow.addEventListener("pointerup", (e) => {
    if (!down || e.pointerId !== down.id) return;
    const { card, x0, y0 } = down;
    down = null;
    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest(".word-card");
    if (over === card || isTapDistance(x0, y0, e.clientX, e.clientY)) onTap(card);
  });
  choiceRow.addEventListener("pointercancel", (e) => {
    if (down?.id === e.pointerId) down = null;
  });
  choiceRow.addEventListener("click", (e) => {
    const card = (e.target as Element).closest<HTMLButtonElement>(".word-card");
    if (card && e.detail === 0) onTap(card);
  });

  function onTap(card: HTMLButtonElement) {
    unlockAudio();
    const r = game.tap(card.dataset.word!);
    if (r.kind === "ignored") return;
    keep();
    if (r.kind === "wrong") {
      restart(card, "wiggle");
      boop();
      if (r.hint) choiceEls.get(game.answer!)?.classList.add("glow");
      // Nothing is said again (Liz, Dec 6): the wiggle settles and the cards take taps.
      const my = ++seq;
      game.lock();
      setState("wrong");
      later(() => {
        if (!alive || my !== seq) return;
        game.unlock();
        setState("await");
      }, 420);
      return;
    }
    void found(card);
  }

  // ---------- the right card ----------

  async function found(card: HTMLButtonElement) {
    const my = ++seq;
    const i = game.index;
    const s = game.sentence!;
    const clean = game.wrongTaps[i] === 0;
    setState("finish");
    speaker.classList.remove("talking");
    const from = card.getBoundingClientRect();
    card.classList.remove("glow", "wiggle");
    card.classList.add("gone");
    const landed = h("span", { class: "word-card", "data-word": s.cards[s.gap] }, cardFace(s.cards[s.gap]));
    gapEl.replaceChildren(landed);
    gapEl.classList.add("filled");
    flipFrom(landed, from);
    pop();
    await sayWordCard(s.cards[s.gap]);
    await wait(250);
    if (!alive || my !== seq) return;
    // The whole sentence, every card lit.
    sentenceRow.classList.add("saying");
    logSaid(s.id);
    await saySentence(s.id, sentenceText(s));
    sentenceRow.classList.remove("saying");
    if (!alive || my !== seq) return;
    restart(pictures, "bounce");
    if (reducedMotion()) restart(pictures, "glow-fade");
    else cleanups.push(pageBurst(pictures, 1100));
    twinkle();
    await flyPebble(pictures.firstElementChild ?? sentenceRow, pebbles.slots[i], s, clean, cleanups, () => {
      pebbles.set(i, s, clean);
      clink(clean);
    });
    await wait(NEXT_MS);
    if (!alive || my !== seq) return;
    if (game.next()) {
      deal(game.sentence!);
      later(() => void prompt(), 450);
    } else results();
  }

  // ---------- results ----------

  function record() {
    if (recorded) return;
    recorded = true;
    void recordSentence(id, game.hits, game.stars);
    void saveInProgress("fill", id, undefined);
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
      playAgain: () => nav.fill(stage.id),
      goOn: () => nav.sentencePath("fill", { setId: id, before: bestBefore }),
      later,
      cleanups,
    });
  }

  if (resumed) game.sentences.slice(0, game.index).forEach((s, i) => pebbles.set(i, s, game.wrongTaps[i] === 0));

  return {
    el,
    mounted() {
      preloadKana(stage.sentences.flatMap((s) => s.cards.filter((c) => c.length === 1)));
      preloadSentences(
        stage.sentences.map((s) => s.id),
        stage.sentences.flatMap((s) => [...s.cards, ...s.choices]),
      );
      later(() => void preloadDance(), 1500);
      if (UNDER_TEST) (window as unknown as { sentenceSaid?: string[] }).sentenceSaid = [];
      deal(game.sentence!);
      setState("prompt");
      later(() => void prompt(), 600);
    },
    destroy() {
      alive = false;
      seq++;
      // Left after the last card was found, before the stars: the game still counts.
      if (!recorded && game.filled && game.index === game.sentences.length - 1) {
        game.next();
        record();
      }
      game.lock();
      timers.forEach(clearTimeout);
      cleanups.forEach((f) => f());
    },
  };
}
