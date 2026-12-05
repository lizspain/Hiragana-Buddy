// Look & Write's Colours stage pictures: one paint splat per colour, drawn in
// code so each colour is exactly right (docs/VOCAB-SPELLING-DESIGN.md
// "Expansion stages"). Writes public/vocab/<id>.svg for every Colours word.
//
//   node scripts/make-colour-pictures.mjs

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const OUTLINE = "#1c1917"; // the app's ink, like the drawn pictures' outlines

/** The colour for each word: plain crayon colours a child would name. */
const COLOURS = {
  aka: "#e53935", // red
  chairo: "#8d5a2b", // brown, kept alongside orange: a good one to know too (Liz, Dec 2026)
  kiiro: "#fdd835", // yellow
  midori: "#43a047", // green
  ao: "#1e88e5", // blue
  murasaki: "#8e44ad", // purple
  kuro: "#2b2b2b", // black (a little off the outline, so the outline still reads)
  shiro: "#ffffff", // white
  orenji: "#fb8c00", // orange: おれんじ, as the class's worksheet spells it (Liz, Dec 2026)
};

// A small seeded random, so every run draws the same splats.
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

/** A smooth closed blob through `n` points around (cx, cy), radius r ± wobble. */
function blob(cx, cy, r, n, wobble, rand) {
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + (rand() * 2 - 1) * wobble;
    return [cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k];
  });
  // Closed Catmull-Rom → cubic Béziers.
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d + "Z";
}

/** A paint splat: a lumpy body with a few round arms, plus droplets around it. */
function splat(seed, fill) {
  const rand = rng(seed);
  const parts = [];
  // Body: alternating long and short radii give the splashed-out lobes.
  const n = 14;
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + rand() * 0.15;
    const r = (i % 2 ? 118 : 144) + rand() * 22;
    return [256 + Math.cos(a) * r, 256 + Math.sin(a) * r];
  });
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 5, p1[1] + (p2[1] - p0[1]) / 5];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 5, p2[1] - (p3[1] - p1[1]) / 5];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  parts.push(d + "Z");
  // Droplets, out past the lobes.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.5 + rand() * 0.9;
    const dist = 192 + rand() * 16;
    const r = 12 + rand() * 10;
    parts.push(blob(256 + Math.cos(a) * dist, 256 + Math.sin(a) * dist, r, 7, 0.12, rand));
  }
  const paths = parts.map((p) => `<path d="${p}"/>`).join("");
  // Shine: a soft light streak, like the drawn pictures' highlights.
  const shine = fill === "#ffffff" ? "" : `<path d="M180 170 Q205 140 245 136" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="18" stroke-linecap="round"/>`;
  return `<g fill="${fill}" stroke="${OUTLINE}" stroke-width="12" stroke-linejoin="round">${paths}</g>${shine}`;
}

const words = JSON.parse(readFileSync(join(ROOT, "data", "vocab-words.json"), "utf8")).words.filter((w) => w.stage === "colours");
for (const [i, w] of words.entries()) {
  const fill = COLOURS[w.id];
  if (!fill) throw new Error(`No colour for ${w.id}`);
  // White needs something behind it to show: a light cream disc.
  const back = fill === "#ffffff" ? `<circle cx="256" cy="256" r="246" fill="#efe0c4"/>` : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${back}${splat(101 + i * 37, fill)}</svg>\n`;
  writeFileSync(join(ROOT, "public", "vocab", w.senses[0].picture), svg);
}
console.log(`${words.length} colour pictures in public/vocab/`);
