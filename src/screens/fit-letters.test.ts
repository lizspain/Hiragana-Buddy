import { describe, expect, it } from "vitest";
import { letterSize, MAX_LETTER, MIN_LETTER } from "./fit-letters";

describe("letterSize", () => {
  it("keeps short words at full size when there is room", () => {
    expect(letterSize(3, 900, 400, 14)).toBe(MAX_LETTER);
  });

  it("shrinks a long word to fit the height left on an iPad in landscape", () => {
    const s = letterSize(8, 900, 140, 14, MAX_LETTER, 6);
    expect(s + 6).toBeLessThanOrEqual(140);
    // One row, as wide as the row allows: 8 tiles of 100 px plus 7 gaps of 14 = 898 px.
    expect(s).toBe(94);
  });

  it("wraps onto more rows when that allows bigger letters", () => {
    // 6 letters on a narrow screen with plenty of height: two rows of 3 beat one row of 6.
    const s = letterSize(6, 360, 400, 10);
    const perRow = Math.floor((360 + 10) / (s + 10));
    expect(perRow).toBeLessThan(6);
    expect(s).toBeGreaterThan(100);
  });

  it("never returns a size whose rows overflow the height", () => {
    for (const n of [1, 4, 9, 14])
      for (const h of [80, 150, 300]) {
        const s = letterSize(n, 700, h, 12, MAX_LETTER, 6);
        if (!s) continue;
        const tile = s + 6;
        const rows = Math.ceil(n / Math.max(1, Math.floor((700 + 12) / (tile + 12))));
        expect(rows * tile + (rows - 1) * 12).toBeLessThanOrEqual(h);
      }
  });

  it("returns 0 when even the smallest letters don't fit", () => {
    expect(letterSize(14, 300, MIN_LETTER - 1, 10)).toBe(0);
  });
});
