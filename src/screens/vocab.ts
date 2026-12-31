// Look & Write: see a picture, hear its word, spell it with kana tiles
// (docs/VOCAB-SPELLING-DESIGN.md). The rules live in vocab/game.ts; this
// screen draws them and handles taps and drags.
//
// Per word: the picture arrives and its word is said (taps wait). A tap sends
// a tile to the leftmost empty slot; a drag can drop it on any empty slot. A
// right tile lands and says its sound, leaving its gap; a wrong one wiggles
// with a soft boop, slides back, and the word is said again. After the third
// wrong tile the tile for the leftmost empty slot glows. A finished word says
// each letter, then the word, bounces, sprays stars, drops a pebble in the
// tray (gold when no tile was wrong) and the next word starts by itself.
// Home leaves at once; the game is kept after every tile, and the same stage
// picks up where it stopped (Liz, Nov 2026).
//
// A golden stone plays the same stage from memory (Liz, Dec 6 2026): the word
// isn't said when its picture arrives or after a wrong tile, and there is no
// play button; only the finished word says its letters and then the word.

import "../match/match.css";
import "../vocab/vocab.css";
import type { Nav, Screen } from "../app";
import { showResults } from "../match/results";
import { boop, clink, onVoiceTrouble, pop, preloadKana, preloadVocab, sayKana, sayVocab, stepChime, thunk, twinkle, unlockAudio } from "../ui/audio";
import { pageBurst } from "../ui/burst";
import { preloadDance } from "../ui/dance";
import { h, ICON, iconButton, kanaSvg } from "../ui/dom";
import { isHandContact, isRestingTouch, isTapDistance } from "../ui/pen";
import { getInProgress, getSettings, recordVocab, saveInProgress, saveSettings, vocabBestStars } from "../store";
import { isSokuonTile } from "../engine/kana";
import { WIDE_TILE } from "../vocab/config";
import { VocabGame, type PlaceResult } from "../vocab/game";
import { baseStageId, goldId, isGoldId, setKana, stageById, VOCAB_STAGES, VOCAB_WORDS, type VocabSense, type VocabStage, type VocabWord } from "../vocab/stages";

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const UNDER_TEST = typeof navigator !== "undefined" && navigator.webdriver;
/** A press that moves this far (px) picks the tile up to follow the finger. A
 *  short one released off every slot is still a tap (isTapDistance). */
const DRAG_PX = 16;
/** A drop this close to a slot (fraction of its size) still counts as on it: generous for small fingers. */
const SLOT_REACH = 0.35;
/** Between a finished word's finish and the next picture. */
const NEXT_WORD_MS = 500;

export const pictureUrl = (s: VocabSense) => `vocab/${s.picture}`;

/**
 * The first-visit practice word (つき, moon): not scored, no pebble. A hand
 * shows the two moves on it: tap a tile, then drag one to its slot. Its extra
 * tile comes from class set 1 like any 1A word.
 */
const PRACTICE: VocabStage = { id: "practice", set: 1, kind: "class", words: VOCAB_WORDS.filter((w) => w.id === "tsuki"), setKana: setKana(1) };

/** A tile's class, and its slot's once it has landed: a kana with its small っ is wide, so its letters are the size of the others' (Liz, Dec 31 2026). */
const tileClass = (base: string, k: string) => (isSokuonTile(k) ? `${base} wide` : base);

/** Tests read what was said, in order, from here; a child never sees it. */
function logSaid(what: string) {
  if (!UNDER_TEST) return;
  const w = window as unknown as { vocabSaid?: string[] };
  (w.vocabSaid ??= []).push(what);
}

export function vocabScreen(nav: Nav, stageId = VOCAB_STAGES[0].id): Screen {
  const stage = stageById(baseStageId(stageId)) ?? VOCAB_STAGES[0];
  /** A golden stone: the words aren't said until they're spelled. */
  const gold = isGoldId(stageId) && stage.id === baseStageId(stageId);
  /** The stone this game counts for: the stage, or its golden stone. */
  const stoneId = gold ? goldId(stage.id) : stage.id;
  /** For the path: this stone's best before this game, so new stars can fly onto it. */
  const bestBefore = vocabBestStars(stoneId);
  const saved = getInProgress("vocab", stoneId);
  const realGame = new VocabGame(stage, undefined, saved);
  /** Carrying on a game left part way. */
  const resumed = !!saved && VocabGame.fits(saved, stage);
  /** The finished game's result has been saved. */
  let recorded = false;
  /** Keep the game as it stands, so this stage picks up here next time. */
  const keep = () => void saveInProgress("vocab", stoneId, realGame.save());
  /** The very first game opens with the practice word. */
  let practicing = !gold && !getSettings().vocabPracticeDone && PRACTICE.words.length === 1 && !resumed;
  let game = practicing ? new VocabGame(PRACTICE) : realGame;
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

  const traySlots = realGame.words.map((_, i) => h("span", { class: "slot", style: `--i:${i}` }));
  const tray = h("div", { class: "match-tray", style: `--count:${traySlots.length}`, "data-testid": "tray", role: "img", "aria-label": "Pebble tray" }, traySlots);

  const soundHint = h("span", { class: "sound-hint", html: ICON.soundOff, "aria-hidden": "true" });
  // The say-it-again button sits at the picture's lower right (Liz, Nov 2026).
  const speaker = h(
    "button",
    { class: "shelf-play hear-play vocab-say", "data-quiet": "", "data-testid": "speaker", "aria-label": "Hear it again" },
    h("span", { class: "shelf-play-icon", html: ICON.speaker }),
    soundHint,
  );

  const pictures = h("button", { class: "vocab-pictures", "data-quiet": "", "data-testid": "picture", "aria-label": "Hear it again" });
  const slotRow = h("div", { class: "vocab-slots", "data-testid": "slots" });
  const tileRow = h("div", { class: "vocab-tiles", "data-testid": "tiles" });
  // Golden: nothing to tap for the word, so no play button.
  const look = h("div", { class: "vocab-look" }, pictures, gold ? null : speaker);
  const stageEl = h("main", { class: "vocab-stage" }, look, slotRow, tileRow);

  const el = h(
    "div",
    {
      class: gold ? "screen vocab gold" : "screen vocab",
      "data-testid": "vocab",
      "data-state": "prompt",
      "data-stage": stage.id,
      "data-gold": String(gold),
      "data-index": "0",
      "data-practice": String(practicing),
      // Tiles are sized for the stage's longest word, so 5 tiles (むらさき + the extra) fit a phone.
      // A kana with its small っ is a wide tile and counts as WIDE_TILE tiles; the extra is never one.
      style: `--n:${Math.max(4, ...stage.words.map((w) => w.kana.reduce((n, k) => n + (isSokuonTile(k) ? WIDE_TILE : 1), 0) + 1))};--wide:${WIDE_TILE}`,
    },
    // The top bar holds only navigation; the game's own tray sits under it (Liz, Nov 2026).
    h("header", { class: "topbar" }, iconButton(ICON.home, "Home", () => nav.home(), "home")),
    h("div", { class: "game-tray-row" }, tray),
    stageEl,
  );

  const setState = (s: string) => {
    el.dataset.state = s;
    el.dataset.index = String(game.index);
    if (UNDER_TEST) {
      el.dataset.word = game.word?.kana.join("") ?? "";
      el.dataset.tiles = game.word?.kana.join(" ") ?? "";
    }
  };

  let tileEls = new Map<number, HTMLButtonElement>();
  let slotEls: HTMLElement[] = [];
  let pictureEls: HTMLElement[] = [];

  /** Lay out the current word: its picture(s), empty slots, and tiles. */
  function deal(word: VocabWord) {
    if (UNDER_TEST) {
      el.dataset.word = word.kana.join("");
      el.dataset.tiles = word.kana.join(" ");
    }
    pictures.classList.toggle("two", word.senses.length > 1);
    pictures.classList.remove("bounce", "saying");
    pictureEls = word.senses.map((s) =>
      h("span", { class: "vocab-picture arrive", "data-sense": s.meaning ?? word.meaning }, h("img", { src: pictureUrl(s), alt: "", draggable: "false" })),
    );
    pictures.replaceChildren(...pictureEls);
    // Empty slots are all square: a slot's shape must not show which tile goes there (Liz, Dec 31 2026).
    slotEls = word.kana.map((k, i) => h("span", { class: "vocab-slot", "data-slot": String(i), ...(UNDER_TEST ? { "data-kana": k } : {}) }));
    slotRow.replaceChildren(...slotEls);
    tileEls = new Map();
    tileRow.replaceChildren(
      ...game.tiles.map((t) => {
        const b = h("button", { class: tileClass("match-tile", t.kana), "data-tile": String(t.id), "data-kana": t.kana, "data-quiet": "", "aria-label": "Tile" }, kanaSvg(t.kana));
        tileEls.set(t.id, b);
        return b;
      }),
    );
  }

  // ---------- voice ----------

  /** Say the word for each picture in turn, lighting that picture (はし: bridge, then chopsticks). */
  async function sayWord(my: number) {
    const word = game.word!;
    const two = word.senses.length > 1;
    for (let i = 0; i < word.senses.length; i++) {
      if (my !== seq || !alive) return;
      if (two) {
        pictures.classList.add("saying");
        pictureEls.forEach((p, j) => p.classList.toggle("lit", i === j));
      }
      logSaid(word.senses[i].clip.replace(".mp3", ""));
      await sayVocab(word.senses[i].clip, word.kana);
      if (two && i < word.senses.length - 1) await wait(250);
    }
    if (two && my === seq) {
      pictures.classList.remove("saying");
      pictureEls.forEach((p) => p.classList.remove("lit"));
    }
  }

  /** The prompt (or a free replay): taps wait until the word has been said. */
  async function prompt() {
    if (game.done) return;
    const my = ++seq;
    game.lock();
    setState("prompt");
    // Golden: the picture is the whole prompt; the word waits until it's spelled.
    if (!gold) {
      speaker.classList.add("talking");
      await sayWord(my);
      if (!alive || my !== seq) return;
    }
    speaker.classList.remove("talking");
    game.unlock();
    setState("await");
    if (practicing) guide();
  }

  const replay = () => {
    unlockAudio();
    if (gold) return; // golden: the picture says nothing until its word is spelled
    soundHint.classList.remove("show");
    if (el.dataset.state === "await" || el.dataset.state === "prompt" || el.dataset.state === "wrong") void prompt();
  };
  speaker.addEventListener("click", replay);
  pictures.addEventListener("click", replay);
  cleanups.push(onVoiceTrouble(() => soundHint.classList.add("show")));

  // ---------- taps and drags on tiles ----------
  //
  // One finger at a time (a resting one gives way to a new touch); a
  // whole-hand contact never counts. Released without moving: a tap,
  // Lifted within TAP_SLOP_PX of where it landed, and not over a slot: a tap,
  // wherever the finger wandered (a wobbly tap is still a tap). Moved past
  // DRAG_PX the tile follows the finger; released over a slot (generously),
  // it's offered to that slot; anywhere else, far away, it slides home and
  // counts as nothing. A dragged tile that doesn't fit counts as a wrong tile
  // only when let go right over the slot; short of it, it just slides home.
  // pointercancel slides it home too, never counted.

  let held: { id: number; tile: HTMLButtonElement; x0: number; y0: number; t0: number; dragging: boolean; over: HTMLElement | null } | null = null;

  tileRow.addEventListener("pointerdown", (e) => {
    const tile = (e.target as Element).closest<HTMLButtonElement>(".match-tile");
    if (!tile || isHandContact(e) || (e.pointerType === "mouse" && e.button !== 0)) return;
    // One finger at a time, but a thumb resting on a tile gives way to a new touch.
    if (held && (held.dragging || !isRestingTouch(held.t0))) return;
    if (game.isLocked) return; // touches during a lock are ignored, not counted
    held = { id: e.pointerId, tile, x0: e.clientX, y0: e.clientY, t0: performance.now(), dragging: false, over: null };
    hideHand();
    try {
      tile.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic events in tests */
    }
  });

  tileRow.addEventListener("pointermove", (e) => {
    if (!held || e.pointerId !== held.id) return;
    const dx = e.clientX - held.x0;
    const dy = e.clientY - held.y0;
    if (!held.dragging && Math.hypot(dx, dy) < DRAG_PX) return;
    if (!held.dragging) {
      held.dragging = true;
      held.tile.classList.remove("wiggle", "sliding-back");
      held.tile.classList.add("dragging");
      thunk(); // picked up
    }
    held.tile.style.transform = `translate(${dx}px, ${dy}px) scale(1.06)`;
    const over = slotAt(e.clientX, e.clientY);
    if (over !== held.over) {
      held.over?.classList.remove("over");
      over?.classList.add("over");
      held.over = over;
    }
  });

  tileRow.addEventListener("pointerup", (e) => {
    if (!held || e.pointerId !== held.id) return;
    const h0 = held;
    held = null;
    h0.over?.classList.remove("over");
    const id = Number(h0.tile.dataset.tile);
    const slot = h0.dragging ? slotAt(e.clientX, e.clientY) : null;
    // A dragged tile counts against the word only when it is let go right over
    // an empty slot (Liz, Nov 28). Let go short of the slots, a wrong one just
    // slides home; a right one is still taken (a wobbly tap, or near its slot).
    if (!slot && isTapDistance(h0.x0, h0.y0, e.clientX, e.clientY)) {
      if (h0.dragging && !game.fits(id)) return slideBack(h0.tile);
      h0.tile.classList.remove("dragging");
      return onPlace(h0.tile, game.tap(id));
    }
    if (!slot) return slideBack(h0.tile);
    const n = Number(slot.dataset.slot);
    if (!game.fits(id, n) && !isOver(slot, e.clientX, e.clientY)) return slideBack(h0.tile);
    const r = game.drop(id, n);
    if (r.kind === "ignored") return slideBack(h0.tile);
    onPlace(h0.tile, r);
  });

  tileRow.addEventListener("pointercancel", (e) => {
    if (!held || e.pointerId !== held.id) return;
    held.over?.classList.remove("over");
    if (held.dragging) slideBack(held.tile);
    held = null;
  });

  // Keyboard (Enter/Space on a focused tile) counts as a tap.
  tileRow.addEventListener("click", (e) => {
    const tile = (e.target as Element).closest<HTMLButtonElement>(".match-tile");
    if (tile && e.detail === 0) onPlace(tile, game.tap(Number(tile.dataset.tile)));
  });

  const isOver = (el: HTMLElement, x: number, y: number) => {
    const r = el.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  };

  /** The empty slot under (or close to) a point. */
  function slotAt(x: number, y: number): HTMLElement | null {
    let best: HTMLElement | null = null;
    let bestD = Infinity;
    for (const s of slotEls) {
      if (s.classList.contains("filled")) continue;
      const r = s.getBoundingClientRect();
      const m = r.width * SLOT_REACH;
      if (x < r.left - m || x > r.right + m || y < r.top - m || y > r.bottom + m) continue;
      const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  function slideBack(tile: HTMLButtonElement) {
    tile.classList.remove("dragging");
    if (practicing && !game.isLocked) later(guide, 400);
    if (reducedMotion() || !tile.style.transform) {
      tile.style.transform = "";
      return;
    }
    tile.classList.add("sliding-back");
    void tile.offsetWidth;
    tile.style.transform = "";
    later(() => tile.classList.remove("sliding-back"), 300);
  }

  function onPlace(tile: HTMLButtonElement, r: PlaceResult) {
    unlockAudio();
    if (r.kind === "ignored") return slideBack(tile);
    if (game === realGame) keep();
    if (r.kind === "wrong") {
      slideBack(tile);
      restart(tile, "wiggle");
      boop();
      if (r.hint) {
        const glow = game.hintTile;
        for (const [id, t] of tileEls) t.classList.toggle("glow", id === glow);
      }
      game.lock();
      setState("wrong");
      later(() => void prompt(), 420); // the word again
      return;
    }
    placed(tile, r.slot, r.wordDone);
  }

  /** A right tile: it lands in its slot and says its sound; its gap below stays. */
  function placed(tile: HTMLButtonElement, slot: number, wordDone: boolean) {
    const k = tile.dataset.kana!;
    const slotEl = slotEls[slot];
    const from = tile.getBoundingClientRect();
    tile.classList.remove("glow", "wiggle", "dragging");
    tile.classList.add("gone");
    tile.style.transform = "";
    const landed = h("span", { class: tileClass("match-tile", k), "data-kana": k }, kanaSvg(k));
    slotEl.replaceChildren(landed);
    // The slot takes its tile's shape only now, as a blank does in the sentence games.
    slotEl.classList.add("filled");
    slotEl.classList.toggle("wide", isSokuonTile(k));
    // Keep the glow on whichever tile still fits the leftmost empty slot.
    const glow = game.hintTile;
    for (const [id, t] of tileEls) t.classList.toggle("glow", id === glow);
    if (!reducedMotion() && from.width) {
      const to = slotEl.getBoundingClientRect();
      landed.animate(
        [{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` }, { transform: "none" }],
        { duration: 260, easing: "cubic-bezier(.23,1,.32,1)" },
      );
    }
    pop();
    stepChime(slot);
    if (!wordDone) {
      seq++; // a replay still running stops; the tile's sound cuts in
      speaker.classList.remove("talking");
      void sayKana(k);
      if (practicing) later(guide, 500);
      return;
    }
    hideHand();
    void finish();
  }

  // ---------- a finished word ----------

  async function finish() {
    const my = ++seq;
    const i = game.index;
    const word = game.word!;
    const clean = game.wrongTiles[i] === 0;
    setState("finish");
    speaker.classList.remove("talking");
    await wait(320);
    // Each letter says its sound, left to right …
    for (let s = 0; s < slotEls.length; s++) {
      if (!alive || my !== seq) return;
      slotEls[s].classList.add("saying");
      logSaid(word.kana[s]);
      await sayKana(word.kana[s], s === 0);
      slotEls[s].classList.remove("saying");
      await wait(80);
    }
    if (!alive || my !== seq) return;
    // … then the whole word, the picture bounces, and stars spray out.
    await wait(200);
    await sayWord(my);
    if (!alive || my !== seq) return;
    restart(pictures, "bounce");
    // Reduced motion: no flying stars, a soft golden glow that fades in and out instead.
    if (reducedMotion()) restart(pictures, "glow-fade");
    else cleanups.push(pageBurst(pictures, 1100));
    twinkle();
    if (practicing) {
      await wait(900);
      if (!alive || my !== seq) return;
      practicing = false;
      el.dataset.practice = "false";
      void saveSettings({ vocabPracticeDone: true });
      game = realGame;
      deal(game.word!);
      later(() => void prompt(), 450);
      return;
    }
    await dropPebble(i, word, clean);
    await wait(NEXT_WORD_MS);
    if (!alive || my !== seq) return;
    if (game.next()) {
      deal(game.word!);
      later(() => void prompt(), 450);
    } else results();
  }

  /** A word's pebble sitting in its tray slot: gold when it was clean. */
  function setPebble(i: number, word: VocabWord, clean: boolean) {
    const slot = traySlots[i];
    slot.replaceChildren(h("span", { class: clean ? "pebble gold" : "pebble" }, h("img", { src: pictureUrl(word.senses[0]), alt: "" })));
    slot.classList.add("filled");
    slot.dataset.clean = String(clean);
  }

  /** The word's pebble flies from the picture into its tray slot: gold when it was clean. */
  async function dropPebble(i: number, word: VocabWord, clean: boolean) {
    const slot = traySlots[i];
    const put = () => {
      setPebble(i, word, clean);
      clink(clean);
    };
    const from = pictureEls[0]?.getBoundingClientRect();
    if (reducedMotion() || !from?.width) return put();
    const to = slot.getBoundingClientRect();
    const fly = h("span", { class: clean ? "pebble gold flying" : "pebble flying", "aria-hidden": "true" }, h("img", { src: pictureUrl(word.senses[0]), alt: "" }));
    Object.assign(fly.style, { position: "fixed", zIndex: "40", left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px`, padding: `${to.width * 0.14}px` });
    document.body.appendChild(fly);
    cleanups.push(() => fly.remove());
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    await fly
      .animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(2.2)`, opacity: 0.2 },
          { transform: `translate(${dx * 0.4}px, ${dy * 0.5 - 50}px) scale(1.6)`, opacity: 1, offset: 0.5 },
          { transform: "none", opacity: 1 },
        ],
        { duration: 600, easing: "cubic-bezier(.45,0,.3,1)" },
      )
      .finished.catch(() => undefined);
    fly.remove();
    put();
  }

  // ---------- the practice word's hand ----------
  //
  // First letter: the hand taps the tile that fits the leftmost empty slot.
  // After that: it drags the next fitting tile to its slot, over and over,
  // until the child does it. It never moves a tile itself.

  const hand = h("div", { class: "vocab-hand", "aria-hidden": "true", html: ICON.hand });
  let handAnim: Animation | null = null;

  function hideHand() {
    handAnim?.cancel();
    handAnim = null;
    hand.classList.remove("show", "tap");
  }

  /** Where the hand's box goes so its fingertip sits on a point. */
  const fingertipAt = (x: number, y: number) => {
    const size = hand.offsetWidth || 90;
    return { left: x - size * 0.42, top: y - size * 0.1 };
  };
  /** Where the fingertip touches a tile or slot: low and right of centre, so the kana stays in view. */
  const centre = (e: Element) => {
    const r = e.getBoundingClientRect();
    return { x: r.left + r.width * 0.72, y: r.top + r.height * 0.74 };
  };

  function guide() {
    if (!alive || !practicing || game.isLocked || held) return;
    hideHand();
    const slot = game.leftmostEmpty;
    if (slot < 0) return;
    const fits = game.tiles.find((t) => t.slot === null && t.kana === game.word!.kana[slot]);
    const tile = fits && tileEls.get(fits.id);
    if (!tile) return;
    if (!hand.isConnected) el.appendChild(hand);
    const from = centre(tile);
    const p = fingertipAt(from.x, from.y);
    Object.assign(hand.style, { left: `${p.left}px`, top: `${p.top}px` });
    hand.classList.add("show");
    el.dataset.hand = slot === 0 ? "tap" : "drag";
    if (slot === 0 || reducedMotion()) {
      hand.classList.add("tap");
      return;
    }
    const to = centre(slotEls[slot]);
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    handAnim = hand.animate(
      [
        { transform: "translate(0, 0)", opacity: 0, offset: 0 },
        { transform: "translate(0, 0)", opacity: 1, offset: 0.12 },
        { transform: "translate(0, 0) scale(0.9)", opacity: 1, offset: 0.25 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.9)`, opacity: 1, offset: 0.7 },
        { transform: `translate(${dx}px, ${dy}px)`, opacity: 1, offset: 0.82 },
        { transform: `translate(${dx}px, ${dy}px)`, opacity: 0, offset: 1 },
      ],
      { duration: 2200, iterations: Infinity, easing: "ease-in-out" },
    );
  }
  cleanups.push(() => hand.remove());

  // ---------- results ----------

  function record() {
    if (recorded) return;
    recorded = true;
    void recordVocab(stoneId, realGame.cleanWords, realGame.stars);
    void saveInProgress("vocab", stoneId, undefined);
  }

  function results() {
    setState("results");
    el.dataset.stars = String(game.stars);
    el.dataset.clean = String(game.cleanWords);
    record();
    showResults({
      screen: el,
      stage: stageEl,
      tray,
      stars: game.stars,
      playAgain: () => nav.vocab(stoneId),
      goOn: () => nav.vocabPath({ setId: stoneId, before: bestBefore }),
      later,
      cleanups,
    });
  }

  // ---------- carrying on a game left part way ----------

  // The finished words' pebbles are back in the tray.
  if (resumed) realGame.words.slice(0, realGame.index).forEach((w, i) => setPebble(i, w, realGame.wrongTiles[i] === 0));

  return {
    el,
    mounted() {
      preloadKana(stage.setKana);
      preloadVocab(stage.words.flatMap((w) => w.senses.map((s) => s.clip)));
      later(() => void preloadDance(), 1500);
      if (UNDER_TEST) (window as unknown as { vocabSaid?: string[] }).vocabSaid = [];
      deal(game.word!);
      // Carrying on a word that already earned its glow (three wrong tiles).
      const glow = game.hintTile;
      if (glow !== null) tileEls.get(glow)?.classList.add("glow");
      later(() => void prompt(), 600);
    },
    destroy() {
      alive = false;
      seq++;
      // Left after the last word was spelled, before the stars: the game still counts.
      if (!recorded && realGame.wordDone && realGame.index === realGame.words.length - 1) {
        realGame.next();
        record();
      }
      game.lock();
      timers.forEach(clearTimeout);
      cleanups.forEach((f) => f());
    },
  };
}

/** Restart a one-shot CSS animation class. */
function restart(el: HTMLElement, cls: string) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}
