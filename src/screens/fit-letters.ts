// Sizing the "my word" letters so the summary screen fits one screen.

export const MAX_LETTER = 150;
export const MIN_LETTER = 40;

/**
 * The biggest letter size (px) that lets `n` letters, wrapped into rows of
 * width `w`, fit in height `hgt`. Each letter's tile is `frame` px bigger
 * than the letter (its border). 0 when even the smallest letters don't fit.
 */
export function letterSize(n: number, w: number, hgt: number, gap: number, max = MAX_LETTER, frame = 0): number {
  for (let s = Math.floor(max); s >= MIN_LETTER; s--) {
    const tile = s + frame;
    const perRow = Math.max(1, Math.floor((w + gap) / (tile + gap)));
    const rows = Math.ceil(n / perRow);
    if (rows * tile + (rows - 1) * gap <= hgt) return s;
  }
  return 0;
}
