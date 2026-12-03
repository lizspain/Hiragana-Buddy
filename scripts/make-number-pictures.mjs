// Look & Write's Numbers stage pictures: a number of toy blocks, drawn in code
// so every count is exact. Blocks stand in stacks of up to five: 1 to 5 is one
// stack, 6 to 9 a stack of five and the rest beside it, 10 two stacks of five
// (Liz, Dec 2026), so a child can count them or see "five and some more".
// Writes public/vocab/<id>.svg for every Numbers word.
//
//   node scripts/make-number-pictures.mjs

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const OUTLINE = "#1c1917"; // the app's ink, like the drawn pictures' outlines
/** The first stack and the second: two of the palette's colours, so five-and-more reads at a glance. */
const FILLS = ["#f59e0b", "#0ea5c6"];
const SIZE = 512;
const BLOCK = 88; // a block's side: a stack of five nearly fills the picture
const STEP = BLOCK + 4; // a stacked block sits just above the one below
const GAP = 36; // between two stacks
const STROKE = 9;

function block(x, y, fill) {
  return (
    `<rect x="${x}" y="${y}" width="${BLOCK}" height="${BLOCK}" rx="12" fill="${fill}" stroke="${OUTLINE}" stroke-width="${STROKE}" stroke-linejoin="round"/>` +
    // A soft shine along the top left, like the drawn pictures' highlights.
    `<path d="M${x + 16} ${y + BLOCK - 26} V${y + 22} Q${x + 16} ${y + 16} ${x + 22} ${y + 16} H${x + BLOCK - 26}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="9" stroke-linecap="round"/>`
  );
}

/** The blocks for n (1 to 10), centred, standing on one line. */
export function numberPicture(n) {
  const stacks = n <= 5 ? [n] : [5, n - 5];
  const width = stacks.length * BLOCK + (stacks.length - 1) * GAP;
  const left = (SIZE - width) / 2;
  const floor = SIZE - (SIZE - (5 * STEP - 4)) / 2; // a full stack is centred top to bottom
  const parts = [];
  stacks.forEach((count, s) => {
    const x = left + s * (BLOCK + GAP);
    for (let i = 0; i < count; i++) parts.push(block(x, floor - BLOCK - i * STEP, FILLS[s]));
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">${parts.join("")}</svg>\n`;
}

const words = JSON.parse(readFileSync(join(ROOT, "data", "vocab-words.json"), "utf8")).words.filter((w) => w.stage === "numbers");
for (const w of words) writeFileSync(join(ROOT, "public", "vocab", w.senses[0].picture), numberPicture(w.order));
console.log(`${words.length} number pictures in public/vocab/`);
