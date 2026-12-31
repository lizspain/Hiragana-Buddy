// Look & Write tuning knobs and names in one place
// (docs/VOCAB-SPELLING-DESIGN.md, plans/vocab-spelling.md).
// Stars use Listen & Match's STAR_THRESHOLDS (match/config.ts), and the hint
// its HINT_AFTER_WRONG, so both games score and help the same way.

/** The game's name in the app (Liz, Nov 2026). Its home icon is the eye from stage 1A. */
export const VOCAB_NAME = { en: "Look & Write" } as const;

/** The home card's icon: the eye picture (め) from the first set of word pictures. */
export const VOCAB_ICON = "vocab/me.webp";

/** Best stars a stage needs before its golden stone appears beside it (Liz, Dec 6 2026). */
export const GOLD_OPENS_AT = 3;

/** Stars on a golden stone that win it a wreath of leaves: those words are mastered. */
export const WREATH_STARS = 3;

/**
 * A kana with its small っ (ろっ) sits on a wide tile, so both letters are the
 * size of any other tile's (Liz, Dec 31 2026): its width in tile widths. The
 * tile's 14% padding each side plus the letters' box (ui/dom.ts SOKUON_ASPECT):
 * 0.28 + 0.72 × 1.625.
 */
export const WIDE_TILE = 1.45;
