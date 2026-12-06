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
