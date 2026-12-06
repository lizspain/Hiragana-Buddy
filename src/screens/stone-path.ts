// The stepping-stone path, shared by Listen & Match (sets) and Look & Write
// (stages): docs/LISTEN-MATCH.md "Getting in", docs/VOCAB-SPELLING-DESIGN.md
// "Getting in".
//
// One stone per set or stage, with the mascot standing on the current one (the
// first open stone short of 2 stars), centred and bobbing: one tap on it starts
// a game, so a child never chooses from a grid. Each stone shows its face (a
// kana, or a picture) and the best stars earned on it (never empty outlines).
// A stone opens when the one before reaches 2 stars (UNLOCK_STARS), or when a grown-up has
// unlocked the whole path. A stone that isn't open isn't shown at all: the
// path ends at the last open stone (Liz, Nov 2026), so there is never a row of
// closed stones to feel behind on.
//
// Arriving from a game, its new best stars fly onto its stone; if that stone
// just reached 2 stars, the next one appears on the path and the mascot hops
// onto it.
//
// A path can give each stone a golden stone at its right (Look & Write, Liz,
// Dec 6 2026). It appears when its stone reaches `gold.opensAt` stars (or the
// whole path is unlocked), plays apart from the main path (the mascot never
// stands on it), and at `gold.wreathAt` stars wears a wreath of leaves.

import "../match/path.css";
import type { Screen } from "../app";
import { currentStone, pathState, type StoneState } from "../match/progress";
import { stepChime, twinkle, unlockAudio } from "../ui/audio";
import { pebbleSpots } from "./path-dots";
import { h, ICON, iconButton, mascot } from "../ui/dom";

export interface PathArrival {
  /** The set or stage just played. */
  setId: string;
  /** Its best stars before that game. */
  before: 0 | 1 | 2 | 3;
}

export type Best = (id: string) => 0 | 1 | 2 | 3;

/** What the path is made of: everything that differs between the games. */
export interface PathSpec {
  /** Stones in order. */
  ids: readonly string[];
  /** What a stone shows (the set's first kana, the stage's first picture). */
  face: (id: string, i: number) => Node | Node[];
  best: Best;
  unlockAll: boolean;
  play: (id: string) => void;
  /** A stone's name for screen readers ("set 1", "stage 1A"). */
  name: (id: string, i: number) => string;
  /** The screen's testid ("path", "vocab-path"). */
  testId: string;
  /** The stone that must reach 2 stars before this one opens (default: the one before; null: always open). */
  opensAfter?: (id: string, i: number) => string | null;
  /** A golden stone beside each stone (Look & Write). */
  gold?: GoldSpec;
  /** Anything above the path (Listen & Match's My word row). Stones it makes get `stone(...)`. */
  top?: (tools: PathTools) => HTMLElement | null;
  home: () => void;
}

export interface GoldSpec {
  /** The golden stone's id for a stone. */
  id: (id: string) => string;
  /** Best stars its stone needs before it appears. */
  opensAt: number;
  /** Best stars on it that earn the wreath. */
  wreathAt: number;
  /** Its name for screen readers. */
  name: (id: string, i: number) => string;
}

export interface PathTools {
  /** Best stars as drawn before the arrival animation. */
  shown: Best;
  best: Best;
  /** The stars on a stone: only those earned, the ones this visit earned hidden until they fly in. */
  starSlots: (shownBest: number, best: number) => HTMLElement;
  /** Register a stone so its stars can fly in on arrival. */
  register: (id: string, b: HTMLButtonElement) => void;
}

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function stonePath(spec: PathSpec, arrival?: PathArrival): Screen {
  const { ids, unlockAll } = spec;
  const real = spec.best;
  // Draw the path as it was before the game, then animate it to how it is now.
  const shown: Best = (id) => (arrival && id === arrival.setId ? (Math.min(arrival.before, real(id)) as 0 | 1 | 2 | 3) : real(id));
  const before = pathState(ids, shown, unlockAll, spec.opensAfter);
  const after = pathState(ids, real, unlockAll, spec.opensAfter);
  const gold = spec.gold;
  /** Whether stone i's golden stone is out, given best stars and where its stone stands. */
  const goldOpen = (states: readonly StoneState[], best: Best, i: number) =>
    !!gold && states[i].open && (unlockAll || best(ids[i]) >= gold.opensAt);
  let alive = true;

  const stoneEls = new Map<string, HTMLButtonElement>();
  const go = (id: string) => () => {
    unlockAudio();
    spec.play(id);
  };

  // Only earned stars show (never empty outlines). Stars this visit has just
  // earned are there but hidden until each flies in; with none, a hidden
  // placeholder keeps the stone's shape.
  const starSlots = (shownBest: number, best: number) =>
    h(
      "span",
      { class: "stone-stars", "aria-hidden": "true" },
      best === 0
        ? h("span", { class: "star ghost", html: ICON.star })
        : Array.from({ length: best }, (_, i) => h("span", { class: `star ${i < shownBest ? "on" : "pending"}`, html: ICON.star })),
    );

  function pathStone(s: StoneState, i: number): HTMLElement {
    const b = h(
      "button",
      {
        class: `stone${s.open ? "" : " locked"}`,
        "data-testid": "stone",
        "data-set": s.id,
        "data-open": String(s.open),
        "data-best": String(s.best),
        "aria-label": s.open ? `Play ${spec.name(s.id, i)}` : `${spec.name(s.id, i)}, not open yet`,
        disabled: !s.open,
        onclick: go(s.id),
      },
      h("span", { class: "stone-face" }, spec.face(s.id, i)),
      starSlots(s.best, real(s.id)),
    );
    stoneEls.set(s.id, b);
    // Not open yet: not shown (it appears when the stone before reaches 2 stars).
    return h("li", { class: s.open ? "stone-spot" : "stone-spot unseen", style: `--i:${i}` }, b, gold ? goldStone(s, i) : null);
  }

  /** Stone i's golden stone, at its right: hidden until it's out. */
  function goldStone(s: StoneState, i: number): HTMLElement {
    const g = gold!;
    const id = g.id(s.id);
    const open = goldOpen(before, shown, i);
    const name = g.name(s.id, i);
    const b = h(
      "button",
      {
        class: `stone gold${open ? "" : " locked unseen"}${shown(id) >= g.wreathAt ? " wreathed" : ""}`,
        "data-testid": "gold-stone",
        "data-set": id,
        "data-open": String(open),
        "data-best": String(shown(id)),
        "aria-label": open ? `Play ${name}` : `${name}, not open yet`,
        disabled: !open,
        onclick: go(id),
      },
      h("span", { class: "wreath", "aria-hidden": "true", html: WREATH }),
      h("span", { class: "stone-face" }, spec.face(s.id, i)),
      starSlots(shown(id), real(id)),
    );
    stoneEls.set(id, b);
    return b;
  }


  const top = spec.top?.({ shown, best: real, starSlots, register: (id, b) => stoneEls.set(id, b) }) ?? null;

  // ---------- the path ----------

  const trail = h("ol", { class: gold ? "trail with-gold" : "trail" }, before.map(pathStone));
  const dots = h("div", { class: "trail-dots", "aria-hidden": "true" });
  const trailBox = h("div", { class: "trail-box" }, dots, trail);
  const layDots = () => dots.replaceChildren(...pathDots([...trail.querySelectorAll<HTMLElement>(".stone-spot:not(.unseen)")]));
  // The trail's size changes when it lays out, the screen turns, or a stone appears.
  const resize = new ResizeObserver(layDots);
  resize.observe(trailBox);
  const buddy = mascot("path-mascot");
  const placeBuddy = (i: number) => stoneEls.get(ids[i])!.parentElement!.appendChild(buddy);
  const markCurrent = (i: number) => {
    for (const [id, el] of stoneEls) el.classList.toggle("current", id === ids[i]);
  };
  const startAt = currentStone(before);
  placeBuddy(startAt);
  markCurrent(startAt);

  const el = h(
    "div",
    { class: "screen path", "data-testid": spec.testId, "data-ready": "false" },
    h("header", { class: "topbar" }, iconButton(ICON.home, "Home", spec.home, "home")),
    top,
    h("main", { class: "trail-wrap" }, trailBox),
  );

  // ---------- arrival ----------

  /** A star flies down from where the results showed it into its slot. */
  async function flyStar(slot: HTMLElement, step: number) {
    if (!reducedMotion()) {
      const to = slot.getBoundingClientRect();
      const fly = h("span", { class: "flying-star", html: ICON.star, "aria-hidden": "true" });
      document.body.appendChild(fly);
      const fromX = innerWidth / 2 - to.left - to.width / 2;
      const fromY = innerHeight * 0.3 - to.top - to.height / 2;
      Object.assign(fly.style, { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px` });
      await fly
        .animate(
          [
            { transform: `translate(${fromX}px, ${fromY}px) scale(3)`, opacity: 0 },
            { transform: `translate(${fromX * 0.4}px, ${fromY * 0.4 - 40}px) scale(2)`, opacity: 1, offset: 0.4 },
            { transform: "none", opacity: 1 },
          ],
          { duration: 600, easing: "cubic-bezier(.45,0,.3,1)" },
        )
        .finished.catch(() => undefined);
      fly.remove();
    }
    slot.classList.replace("pending", "on");
    slot.classList.add("landed");
    stepChime(step);
  }

  async function hopTo(i: number) {
    const from = buddy.getBoundingClientRect();
    placeBuddy(i);
    markCurrent(i);
    stoneEls.get(ids[i])!.scrollIntoView({ block: "center", behavior: reducedMotion() ? "auto" : "smooth" });
    if (reducedMotion()) return;
    const to = buddy.getBoundingClientRect();
    const dx = from.left - to.left;
    const dy = from.top - to.top;
    await buddy
      .animate(
        [
          { transform: `translate(${dx}px, ${dy}px)` },
          { transform: `translate(${dx / 2}px, ${dy / 2 - 70}px)`, offset: 0.5 },
          { transform: "none" },
        ],
        { duration: 650, easing: "ease-in-out" },
      )
      .finished.catch(() => undefined);
  }

  async function arrive() {
    if (!arrival) return;
    const stone = stoneEls.get(arrival.setId);
    const now = real(arrival.setId);
    if (stone && now > arrival.before) {
      stone.scrollIntoView({ block: "center" });
      await wait(350);
      const slots = [...stone.querySelectorAll<HTMLElement>(".stone-stars .star")];
      for (let s = arrival.before; s < now && alive; s++) await flyStar(slots[s], 2 + s * 2);
      stone.dataset.best = String(now);
    }
    // Stones that just opened appear on the path, then the mascot hops on.
    for (let i = 0; i < ids.length && alive; i++) {
      if (before[i].open || !after[i].open) continue;
      await wait(300);
      const b = stoneEls.get(ids[i])!;
      b.classList.remove("locked");
      b.disabled = false;
      b.dataset.open = "true";
      b.setAttribute("aria-label", `Play ${spec.name(ids[i], i)}`);
      b.parentElement!.classList.remove("unseen");
      b.classList.add("appearing");
      b.scrollIntoView({ block: "center", behavior: reducedMotion() ? "auto" : "smooth" });
      await wait(reducedMotion() ? 320 : 620);
      b.classList.remove("appearing");
    }
    // Golden stones that just came out appear beside their stones.
    for (let i = 0; i < ids.length && alive; i++) {
      if (!gold || goldOpen(before, shown, i) || !goldOpen(after, real, i)) continue;
      await wait(300);
      const id = gold.id(ids[i]);
      const b = stoneEls.get(id)!;
      b.classList.remove("locked", "unseen");
      b.disabled = false;
      b.dataset.open = "true";
      b.setAttribute("aria-label", `Play ${gold.name(ids[i], i)}`);
      b.classList.add("appearing");
      b.scrollIntoView({ block: "center", behavior: reducedMotion() ? "auto" : "smooth" });
      twinkle();
      await wait(reducedMotion() ? 320 : 620);
      b.classList.remove("appearing");
    }
    // A golden stone that just earned its wreath: the leaves grow round it.
    if (gold && alive && arrival && real(arrival.setId) >= gold.wreathAt && arrival.before < gold.wreathAt) {
      const b = stone && stone.classList.contains("gold") ? stone : null;
      if (b) {
        await wait(250);
        b.classList.add("wreathed", "wreath-new");
        twinkle();
        await wait(reducedMotion() ? 300 : 900);
        b.classList.remove("wreath-new");
      }
    }
    const target = currentStone(after);
    if (alive && target !== startAt) {
      await wait(200);
      await hopTo(target);
    }
  }

  return {
    el,
    mounted() {
      stoneEls.get(ids[startAt])!.scrollIntoView({ block: "center" });
      void arrive().finally(() => {
        if (alive) el.dataset.ready = "true";
      });
    },
    destroy() {
      alive = false;
      resize.disconnect();
    },
  };
}

/** A wreath of leaves round a mastered golden stone: two branches meeting at the bottom, open at the top. */
const WREATH = (() => {
  const cx = 100, cy = 88, rx = 94, ry = 80;
  const at = (deg: number) => [cx + rx * Math.cos((deg * Math.PI) / 180), cy + ry * Math.sin((deg * Math.PI) / 180)];
  let leaves = "";
  let stems = "";
  for (const side of [1, -1]) {
    // Bottom (90°) round to near the top: the right branch goes 90 → -55, the left 90 → 235.
    const from = 98, to = 235;
    const deg = (t: number) => (side === -1 ? from + (to - from) * t : 180 - (from + (to - from) * t));
    const pts: string[] = [];
    for (let k = 0; k <= 24; k++) pts.push(at(deg(k / 24)).map((v) => v.toFixed(1)).join(","));
    stems += `<polyline points="${pts.join(" ")}" />`;
    const n = 9;
    for (let k = 0; k < n; k++) {
      const t = (k + 0.6) / (n + 0.2);
      const [x, y] = at(deg(t));
      const [x2, y2] = at(deg(t + 0.01));
      const along = (Math.atan2(y2 - y, x2 - x) * 180) / Math.PI; // the way the branch grows
      const size = 1 - t * 0.35;
      for (const tilt of [-38, 38]) {
        leaves += `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(along + tilt).toFixed(1)}) scale(${size.toFixed(2)})" d="M0 0C5-7 15-7 21 0C15 7 5 7 0 0Z" />`;
      }
    }
  }
  return `<svg viewBox="0 0 200 176" preserveAspectRatio="none"><g class="wreath-stem">${stems}</g><g class="wreath-leaves">${leaves}</g><circle class="wreath-berry" cx="94" cy="${cy + ry + 2}" r="5" /><circle class="wreath-berry" cx="106" cy="${cy + ry + 2}" r="5" /></svg>`;
})();

/** Where a stone sits in the trail box, from layout (a bobbing or appearing stone's animation doesn't move it). */
function stoneBox(spot: HTMLElement) {
  const b = spot.querySelector<HTMLElement>(".stone")!;
  const wander = new DOMMatrix(getComputedStyle(spot).transform === "none" ? undefined : getComputedStyle(spot).transform).m41;
  return {
    x: spot.offsetLeft + wander + b.offsetLeft + b.offsetWidth / 2,
    y: spot.offsetTop + b.offsetTop + b.offsetHeight / 2,
    rx: b.offsetWidth / 2,
    ry: b.offsetHeight / 2,
  };
}

/** Pebbles between each pair of shown stones (in trail-box pixels): see `pebbleSpots`. */
function pathDots(spots: HTMLElement[]): HTMLElement[] {
  const out: HTMLElement[] = [];
  for (let i = 1; i < spots.length; i++)
    for (const p of pebbleSpots(stoneBox(spots[i - 1]), stoneBox(spots[i])))
      out.push(h("span", { class: "path-dot", style: `left:${p.x.toFixed(1)}px;top:${p.y.toFixed(1)}px` }));
  return out;
}
