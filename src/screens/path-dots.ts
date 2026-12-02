// The little pebbles between two stepping stones. They step from the upper
// stone's side, the side the next stone is on, down to the top of the next
// stone, so the path reads as a walk from stone to stone (Liz, Dec 2026: they
// used to sit in a flat row across the gap). When a stone sits straight below
// the one before (reduced motion), they run from one's bottom to the other's top.
// The middle pebble of three bows outward, so the whole path snakes.

export interface Oval {
  /** Centre. */
  x: number;
  y: number;
  /** Half width and half height (stones are near-ovals). */
  rx: number;
  ry: number;
}

/** Room left clear beside a stone, above one, and below one (its lifted edge and shadow). */
export const CLEAR_SIDE = 7;
export const CLEAR_ABOVE = 8;
export const CLEAR_BELOW = 14;
/** How far down a stone's side the first pebble sits, as a share of its half height. */
export const SIDE_DROP = 0.4;
/** Pebbles closer than this are dropped: 3 at most, 1 when the stones nearly touch. */
export const MIN_SPACING = 16;
export const MAX_PEBBLES = 3;
/** How far the middle of three pebbles bows out to the side, in px. */
export const BOW = 7;
/** The first and last of several pebbles sit this share of the way in from the stones, so the gaps from stone to pebble and pebble to pebble look alike. */
export const INSET = 0.15;

/** Pebble centres from stone `a` (above) to stone `b` (below), first to last. */
export function pebbleSpots(a: Oval, b: Oval): { x: number; y: number }[] {
  const dx = b.x - a.x;
  const side = Math.abs(dx) < a.rx / 2 ? 0 : Math.sign(dx);
  const from = side
    ? { x: a.x + side * (a.rx + CLEAR_SIDE), y: a.y + a.ry * SIDE_DROP }
    : { x: a.x, y: a.y + a.ry + CLEAR_BELOW };
  const to = { x: b.x, y: b.y - b.ry - CLEAR_ABOVE };
  if (to.y < from.y) return [];
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  const n = Math.min(MAX_PEBBLES, 1 + Math.floor(dist / MIN_SPACING));
  if (n === 1) return [{ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }];
  return Array.from({ length: n }, (_, k) => {
    // The middle pebble bows out, away from the stone it left, so the
    // stretches join into one winding path (Liz, Dec 2026).
    const middle = n === 3 && k === 1;
    const t = INSET + ((1 - 2 * INSET) * k) / (n - 1);
    return {
      x: from.x + (to.x - from.x) * t + (middle ? side * BOW : 0),
      y: from.y + (to.y - from.y) * t,
    };
  });
}
