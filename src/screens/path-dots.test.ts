import { describe, expect, it } from "vitest";
import { BOW, MAX_PEBBLES, pebbleSpots, type Oval } from "./path-dots";

// A phone's stones (measured at 375 px wide): 130 × 113, the next one 73 px across and 140 px down.
const stone = (x: number, y: number): Oval => ({ x, y, rx: 65, ry: 56.5 });
const outside = (o: Oval, p: { x: number; y: number }) => ((p.x - o.x) / o.rx) ** 2 + ((p.y - o.y) / o.ry) ** 2 > 1;

describe("pebbleSpots", () => {
  const a = stone(188, 190);
  const b = stone(261, 330);
  const spots = pebbleSpots(a, b);

  it("lays 3 pebbles between stones on a phone", () => {
    expect(spots).toHaveLength(MAX_PEBBLES);
  });

  it("starts beside the upper stone, on the next stone's side", () => {
    expect(spots[0].x).toBeGreaterThan(a.x + a.rx);
    expect(spots[0].y).toBeGreaterThan(a.y);
  });

  it("ends on top of the next stone", () => {
    const last = spots[spots.length - 1];
    expect(last.x).toBeCloseTo(b.x);
    expect(last.y).toBeLessThan(b.y - b.ry);
  });

  it("steps downward and keeps every pebble off both stones", () => {
    for (let i = 1; i < spots.length; i++) expect(spots[i].y).toBeGreaterThan(spots[i - 1].y);
    for (const p of spots) {
      expect(outside(a, p)).toBe(true);
      expect(outside(b, p)).toBe(true);
    }
  });

  it("bows the middle pebble outward, past the straight line", () => {
    const lineX = (spots[0].x + spots[2].x) / 2;
    expect(spots[1].x - lineX).toBeCloseTo(BOW);
    const left = pebbleSpots(b, stone(188, 467));
    expect(left[1].x - (left[0].x + left[2].x) / 2).toBeCloseTo(-BOW);
  });

  it("mirrors when the next stone is to the left", () => {
    const left = pebbleSpots(b, stone(188, 467));
    expect(left[0].x).toBeLessThan(b.x - b.rx);
    expect(left[left.length - 1].x).toBeCloseTo(188);
  });

  it("runs bottom to top when a stone is straight below, one pebble if tight, none if they touch", () => {
    const below = pebbleSpots(a, stone(188, 190 + 113 + 60));
    expect(below.every((p) => p.x === 188)).toBe(true);
    expect(below.length).toBeGreaterThan(1);
    expect(pebbleSpots(a, stone(188, 190 + 113 + 25))).toHaveLength(1);
    expect(pebbleSpots(a, stone(188, 190 + 113))).toHaveLength(0);
  });
});
