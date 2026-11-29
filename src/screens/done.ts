// "My word": the child's phase-3 drawings side by side, stars, the word spoken.

import type { Nav, Screen, WordResult } from "../app";
import type { Pt } from "../engine/matcher";
import { fanfare, praise, sayKana, sayWord, unlockAudio } from "../ui/audio";
import { traceSmooth } from "../ui/board";
import { pageBurst } from "../ui/burst";
import { dance } from "../ui/dance";
import { h, ICON, iconButton, quiet, stars } from "../ui/dom";
import { getSettings } from "../store";
import { letterSize, MAX_LETTER } from "./fit-letters";

export function drawingCanvas(strokes: Pt[][], color: string, cls = "my-letter"): HTMLCanvasElement {
  const c = h("canvas", { class: cls });
  let painted = -1;
  const paint = () => {
    const size = c.clientWidth || 120;
    if (size === painted) return;
    painted = size;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = c.height = Math.round(size * dpr);
    const ctx = c.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.setLineDash([size * 0.03, size * 0.03]);
    ctx.strokeStyle = "rgba(217,185,143,.7)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(size / 2, size * 0.06);
    ctx.lineTo(size / 2, size * 0.94);
    ctx.moveTo(size * 0.06, size / 2);
    ctx.lineTo(size * 0.94, size / 2);
    ctx.stroke();
    ctx.restore();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(3, size * 0.055);
    for (const s of strokes) traceSmooth(ctx, s.map(([x, y]) => [x * size, y * size] as Pt));
  };
  requestAnimationFrame(paint);
  // Redraw sharp when the letter is resized (the summary screen fits letters to the window).
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(() => c.isConnected && paint()).observe(c);
  return c;
}

export function doneScreen(nav: Nav, r: WordResult): Screen {
  const color = getSettings().inkColor;
  const word = r.plan.kana;
  const timers: number[] = [];
  const octo = dance("dance");

  // Home (top left) and Again (top right) fade in once the drawn letters are shown.
  const corners = h(
    "header",
    { class: "topbar done-corners" },
    iconButton(ICON.home, "Home", () => nav.home(), "home"),
    h("div", { class: "right" }, iconButton(ICON.replay, "Again", () => nav.write(r.plan))),
  );
  const myWord = h(
    "div",
    { class: "my-word", "data-testid": "my-word", "data-stars": String(r.stars) },
    r.drawings.map((d, i) =>
      h("button", { class: "my-letter-wrap", style: `--i:${i}`, "aria-label": word[i], "data-quiet": "", onclick: () => sayKana(word[i]) }, drawingCanvas(d, color)),
    ),
  );

  const starRow = stars(r.stars, "stars big");
  const el = h(
    "div",
    { class: "screen done" },
    corners,
    h(
      "main",
      { class: "done-body" },
      octo.el,
      starRow,
      myWord,
      h("div", { class: "done-actions" }, quiet(iconButton(ICON.speaker, "Hear my word", () => (unlockAudio(), sayWord(word)), "big-round"))),
      // A clear way back to start another word (blue like "One kana" on the home page).
      h(
        "button",
        { class: "home-big", "aria-label": "Home", "data-testid": "done-home", onclick: () => nav.home() },
        h("span", { html: ICON.home }),
        "Home",
      ),
    ),
  );

  // The letters get the height the octopus, stars and buttons leave free.
  const fitLetters = () => {
    const body = myWord.parentElement;
    if (!body) return;
    el.classList.remove("scroll");
    const rowGap = parseFloat(getComputedStyle(body).rowGap) || 0;
    let used = rowGap * (body.children.length - 1);
    for (const c of Array.from(body.children) as HTMLElement[]) {
      if (c === myWord) continue;
      const m = getComputedStyle(c);
      used += c.offsetHeight + parseFloat(m.marginTop) + parseFloat(m.marginBottom);
    }
    const gap = window.innerHeight < 600 ? 10 : 14;
    const w = Math.min(900, body.clientWidth);
    const max = Math.min(MAX_LETTER, Math.max(72, window.innerWidth * 0.22));
    const tile = myWord.firstElementChild as HTMLElement | null;
    const frame = tile ? tile.offsetWidth - (tile.firstElementChild as HTMLElement).offsetWidth : 0;
    myWord.style.setProperty("--letter-gap", `${gap}px`);
    const size = letterSize(word.length, w, body.clientHeight - used, gap, max, frame);
    // Too short a screen even for small letters (a phone on its side): scroll, as before.
    el.classList.toggle("scroll", !size);
    myWord.style.setProperty("--letter", `${size || 64}px`);
  };
  const fitObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(fitLetters) : null;

  let stopBurst = () => {};
  return {
    el,
    mounted() {
      fitLetters();
      fitObserver?.observe(el);
      fanfare();
      // The burst comes from the last star earned, once it has filled with gold
      // (stars pop in one after another: styles star-in, 0.35 s apart, 0.6 s each).
      const last = starRow.querySelectorAll<HTMLElement>(".star.on")[r.stars - 1];
      let burst = r.stars === 0; // no star to burst from
      const go = () => {
        if (burst) return;
        burst = true;
        stopBurst = pageBurst(last);
      };
      last?.addEventListener("animationend", go, { once: true });
      timers.push(window.setTimeout(go, 350 + r.stars * 350 + 600 + 150)); // if animationend never comes
      // Letters pop in one by one (styles: letter-in, 0.12 s apart, 0.5 s each).
      timers.push(window.setTimeout(() => corners.classList.add("show"), 500 + word.length * 120));
      timers.push(window.setTimeout(() => sayWord(word), 600));
      timers.push(window.setTimeout(() => praise(), 2000));
    },
    destroy() {
      fitObserver?.disconnect();
      timers.forEach(clearTimeout);
      stopBurst();
      octo.stop();
    },
  };
}
