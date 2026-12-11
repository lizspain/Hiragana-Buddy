// Katakana writing (grades 2–3): behind the grown-ups' Katakana setting.

import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { expect, setSettings, test } from "./fixtures";

type Pt = [number, number];
const data = JSON.parse(readFileSync(new URL("../data/kana-strokes.json", import.meta.url), "utf8")).kana as Record<
  string,
  { strokes: { points: Pt[] }[] }
>;
const stage = (page: Page) => page.getByTestId("stage");

async function drawMouse(page: Page, pts: Pt[]) {
  const box = (await stage(page).boundingBox())!;
  const [x, y, size] = (await stage(page).getAttribute("data-cell"))!.split(",").map(Number);
  const map = ([u, v]: Pt): Pt => [box.x + x + u * size, box.y + y + v * size];
  await page.mouse.move(...map(pts[0]));
  await page.mouse.down();
  for (const p of pts.slice(1)) await page.mouse.move(...map(p), { steps: 2 });
  await page.mouse.up();
}

test("with the setting off, the chart has no script switch", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("go-letter").click();
  await expect(page.locator('.chart-cell[data-kana="あ"]')).toBeVisible();
  await expect(page.getByTestId("script-switch")).toHaveCount(0);
});

test("katakana on: switch the chart, write ア in all three phases → 3 stars", async ({ page }) => {
  await page.goto("/");
  await setSettings(page, { katakana: true });
  await page.getByTestId("go-letter").click();
  await page.getByRole("tab", { name: "カタカナ" }).click();
  await expect(page.locator('.chart-cell[data-kana="あ"]')).toHaveCount(0);
  await page.screenshot({ path: `test-results/katakana-chart-${test.info().project.name}.png` });
  await page.locator('.chart-cell[data-kana="ア"]').click();
  await expect(stage(page)).toHaveAttribute("data-kana", "ア");
  const strokes = data["ア"].strokes;
  for (const phase of [1, 2, 3]) {
    for (let k = 0; k < strokes.length; k++) {
      await expect(stage(page)).toHaveAttribute("data-phase", String(phase));
      await expect(stage(page)).toHaveAttribute("data-stroke", String(k));
      await expect(stage(page)).toHaveAttribute("data-busy", "false");
      await drawMouse(page, strokes[k].points);
      await expect(stage(page)).toHaveAttribute("data-outcome", "accept");
    }
  }
  const word = page.getByTestId("my-word");
  await expect(word).toBeVisible({ timeout: 10_000 });
  await expect(word).toHaveAttribute("data-stars", "3");

  // The chart opens on katakana again, and ア wears its stars (あ has none).
  await page.getByTestId("done-home").click();
  await page.getByTestId("go-letter").click();
  await expect(page.locator('.chart-cell[data-kana="ア"] .stars')).toHaveCount(1);
});

test("katakana on: a word's tiles switch to katakana and practice starts on ネ", async ({ page }) => {
  await page.goto("/");
  await setSettings(page, { katakana: true });
  await page.getByTestId("go-word").click();
  await page.getByTestId("word-input").fill("neko");
  const tiles = page.getByTestId("tiles").locator(".tile:not(.add)");
  await expect(tiles).toHaveCount(2);
  await expect(tiles.first()).toHaveAttribute("data-kana", "ね");
  await page.getByRole("tab", { name: "カタカナ" }).click();
  await expect(tiles.first()).toHaveAttribute("data-kana", "ネ");
  await expect(tiles.nth(1)).toHaveAttribute("data-kana", "コ");
  // Typing more keeps the chosen script.
  await page.getByTestId("word-input").fill("nekoda");
  await expect(tiles.nth(2)).toHaveAttribute("data-kana", "ダ");
  await page.screenshot({ path: `test-results/katakana-entry-${test.info().project.name}.png` });
  await page.getByTestId("start").click();
  await expect(stage(page)).toHaveAttribute("data-kana", "ネ");
});

test("katakana on: loanwords start in katakana, names in hiragana, as school teaches", async ({ page }) => {
  await page.goto("/");
  await setSettings(page, { katakana: true });
  await page.getByTestId("go-word").click();
  const input = page.getByTestId("word-input");
  const tiles = page.getByTestId("tiles").locator(".tile:not(.add)");
  const word = async () => (await tiles.evaluateAll((ts) => ts.map((t) => (t as HTMLElement).dataset.kana).join("")));
  const lit = page.locator(".script-switch .chip.on");

  // A loanword: katakana, and one spelling only (its Japanese word is the same word).
  await input.fill("cake");
  await expect.poll(word).toBe("ケーキ");
  await expect(lit).toHaveText("カタカナ");
  await expect(page.locator(".choices .chip")).toHaveCount(0);

  // A name: hiragana.
  await input.fill("Emma");
  await expect.poll(word).toBe("えま");
  await expect(lit).toHaveText("ひらがな");

  // An English word: its sound-spelling in katakana, its Japanese word in hiragana.
  await input.fill("dog");
  await expect.poll(word).toBe("ドッグ");
  await expect(page.locator(".choices .chip").first()).toContainText("ドッグ");
  await page.locator(".choices .chip", { hasText: "いぬ" }).click();
  await expect.poll(word).toBe("いぬ");
  await expect(lit).toHaveText("ひらがな");
  await page.screenshot({ path: `test-results/katakana-defaults-${test.info().project.name}.png` });

  // The grown-up's pick holds while typing, until the box is cleared.
  await input.fill("cake");
  await page.getByRole("tab", { name: "ひらがな" }).click();
  await expect.poll(word).toBe("けーき");
  await input.fill("banana");
  await expect.poll(word).toBe("ばなな");
  await input.fill("");
  await input.fill("banana");
  await expect.poll(word).toBe("バナナ");
});

test("with the setting off, loanwords stay hiragana", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("go-word").click();
  await page.getByTestId("word-input").fill("cake");
  const tiles = page.getByTestId("tiles").locator(".tile:not(.add)");
  await expect(tiles.first()).toHaveAttribute("data-kana", "け");
  await expect(page.getByTestId("script-switch")).toHaveCount(0);
});

// ---------- katakana opens itself (Liz, Dec 6 2026) ----------

const BASIC = [..."あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん"];

/** One-letter practice items, each with one session of the given stars. */
async function seedLetters(page: Page, stars: Record<string, number>) {
  const at = "2026-12-01T10:00:00.000Z";
  const items = Object.entries(stars).map(([k, s]) => ({
    id: `kana:${k}`, profileId: "p1", kind: "kana", input: k, mode: "chart", kana: [k], createdAt: at, lastPracticedAt: at,
    sessions: [{ at, score: s === 3 ? 90 : s === 2 ? 70 : 50, stars: s, perKana: [{ kana: k, score: 70, retries: 0 }], drawing: [] }],
  }));
  await page.evaluate(async (items) => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open("hiragana-buddy");
      r.onupgradeneeded = () => r.result.createObjectStore("data");
      r.onsuccess = () => res(r.result);
      r.onerror = rej;
    });
    const tx = db.transaction("data", "readwrite");
    tx.objectStore("data").put(items, "items");
    await new Promise((r) => (tx.oncomplete = r));
    db.close();
  }, items);
}

/** One setting as stored in IndexedDB (not the app's copy in memory). */
function storedSetting(page: Page, key: string) {
  return page.evaluate(async (key) => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open("hiragana-buddy");
      r.onsuccess = () => res(r.result);
      r.onerror = rej;
    });
    const value = await new Promise<Record<string, unknown> | undefined>((res, rej) => {
      const r = db.transaction("data").objectStore("data").get("settings");
      r.onsuccess = () => res(r.result);
      r.onerror = rej;
    });
    db.close();
    return value?.[key];
  }, key);
}

const allBut = (k: string, s = 2) => Object.fromEntries(BASIC.filter((x) => x !== k).map((x) => [x, s]));

test("katakana stays closed while any letter あ to ん is short of 2 stars", async ({ page }) => {
  await page.goto("/");
  await seedLetters(page, { ...allBut("ぬ", 3), ぬ: 1 });
  await page.reload();
  await page.getByTestId("go-letter").click();
  await expect(page.locator('.chart-cell[data-kana="あ"]')).toBeVisible();
  await expect(page.getByTestId("script-switch")).toHaveCount(0);
});

test("writing the last letter to 2 stars turns katakana on: the カタカナ chip glows until it's tapped", async ({ page }) => {
  await page.goto("/");
  await seedLetters(page, allBut("あ"));
  await page.reload();
  await page.getByTestId("go-letter").click();
  await expect(page.getByTestId("script-switch")).toHaveCount(0);
  await page.locator('.chart-cell[data-kana="あ"]').click();
  const strokes = data["あ"].strokes;
  for (const phase of [1, 2, 3]) {
    for (let k = 0; k < strokes.length; k++) {
      await expect(stage(page)).toHaveAttribute("data-phase", String(phase));
      await expect(stage(page)).toHaveAttribute("data-stroke", String(k));
      await expect(stage(page)).toHaveAttribute("data-busy", "false");
      await drawMouse(page, strokes[k].points);
      await expect(stage(page)).toHaveAttribute("data-outcome", "accept");
    }
  }
  await expect(page.getByTestId("my-word")).toBeVisible({ timeout: 10_000 });
  await page.getByTestId("done-home").click();
  await page.getByTestId("go-letter").click();
  const chip = page.getByTestId("katakana-new");
  await expect(chip).toBeVisible();
  await expect(chip).toHaveClass(/new/);
  await chip.click();
  await expect(page.locator('.chart-cell[data-kana="ア"]')).toBeVisible();
  await expect(chip).not.toHaveClass(/new/);
  // The tap saves in the background: wait until it's stored, or the reload can beat it (CI flake, Dec 2026).
  await expect.poll(() => storedSetting(page, "katakanaNew")).toBe(false);
  // Settled: no glow next time, and katakana stays on.
  await page.reload();
  await page.getByTestId("go-letter").click();
  await expect(page.getByTestId("script-switch")).toBeVisible();
  await expect(page.getByTestId("katakana-new")).toHaveCount(0);
});

test("once earned, a grown-up can turn katakana off and it stays off", async ({ page }) => {
  await page.goto("/");
  await seedLetters(page, allBut("", 2));
  await setSettings(page, { katakana: false, katakanaEarned: true, katakanaNew: false });
  await page.reload();
  await page.getByTestId("go-letter").click();
  await expect(page.locator('.chart-cell[data-kana="あ"]')).toBeVisible();
  await expect(page.getByTestId("script-switch")).toHaveCount(0);
});

test("letters written before the rule came in count: katakana opens on the next visit", async ({ page }) => {
  await page.goto("/");
  await seedLetters(page, allBut("", 3));
  await page.reload();
  await page.getByTestId("go-letter").click();
  await expect(page.getByTestId("katakana-new")).toBeVisible();
});
