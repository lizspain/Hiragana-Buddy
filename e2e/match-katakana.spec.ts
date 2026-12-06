// Listen & Match in katakana (grades 2–3): katakana stones follow the hiragana
// ones when the grown-ups' Katakana setting is on.

import type { Page } from "@playwright/test";
import { expect, setSettings, test } from "./fixtures";

const stone = (page: Page, id: string) => page.locator(`[data-testid=stone][data-set="${id}"]`);
const screen = (page: Page) => page.getByTestId("match");
const board = (page: Page) => page.getByTestId("board");

/** Seed finished games, then reload. */
async function seedResults(page: Page, rows: { setId: string; stars: 1 | 2 | 3 }[]) {
  await page.evaluate(async (rows) => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open("hiragana-buddy");
      r.onupgradeneeded = () => r.result.createObjectStore("data");
      r.onsuccess = () => res(r.result);
      r.onerror = rej;
    });
    const tx = db.transaction("data", "readwrite");
    tx.objectStore("data").put(
      rows.map((r, i) => ({ profileId: "p1", setId: r.setId, stars: r.stars, hits: 8, playedAt: `2026-12-01T00:00:0${i}Z` })),
      "matchResults",
    );
    await new Promise((r) => (tx.oncomplete = r));
    db.close();
  }, rows);
  await page.reload();
}

test("setting off: the path stays the six hiragana stones", async ({ page }) => {
  await page.goto("/");
  await setSettings(page, { unlockPath: true });
  await page.getByTestId("go-listen").click();
  await expect(page.locator("[data-testid=stone]")).toHaveCount(6);
  await expect(stone(page, "kata-1")).toHaveCount(0);
});

test("setting on: seven katakana stones follow, the first opens after the last hiragana stone", async ({ page }) => {
  await page.goto("/");
  await setSettings(page, { katakana: true });
  await page.getByTestId("go-listen").click();
  await expect(page.locator("[data-testid=stone]")).toHaveCount(13);
  // No two stones show the same kana (katakana シ led two sets).
  const faces = await page.locator("[data-testid=stone] .stone-face svg").evaluateAll((els) => els.map((e) => e.innerHTML));
  expect(new Set(faces).size).toBe(faces.length);
  await expect(stone(page, "kata-1")).toHaveAttribute("data-open", "false");

  await seedResults(page, ["class-1", "class-2", "auto-3", "auto-4", "auto-5", "auto-6"].map((setId) => ({ setId, stars: 3 as const })));
  await page.getByTestId("go-listen").click();
  await expect(stone(page, "kata-1")).toHaveAttribute("data-open", "true");
  await expect(stone(page, "kata-1")).toHaveClass(/current/);
  await expect(stone(page, "kata-2")).toHaveAttribute("data-open", "false");
});

test("a katakana stone plays to 3 stars with katakana tiles", async ({ page }) => {
  await page.goto("/");
  await setSettings(page, { katakana: true, unlockPath: true, matchIntroDone: true });
  await page.getByTestId("go-listen").click();
  await stone(page, "kata-1").click({ force: true }); // it may bob
  await expect(screen(page)).toBeVisible();
  const tiles = await board(page).locator(".match-tile").evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.kana!));
  expect(tiles.sort().join("")).toBe([..."カテクミキツタメ"].sort().join(""));
  for (let r = 0; r < 8; r++) {
    await expect(screen(page)).toHaveAttribute("data-round", String(r));
    await expect(screen(page)).toHaveAttribute("data-state", "await", { timeout: 25_000 });
    const k = (await board(page).getAttribute("data-target"))!;
    expect(k).toMatch(/[ァ-ヺ]/);
    await board(page).locator(`.match-tile[data-kana="${k}"]`).click();
  }
  await expect(screen(page)).toHaveAttribute("data-stars", "3");
  await page.getByRole("button", { name: "Go on" }).click({ timeout: 10_000 });
  await expect(page.getByTestId("path")).toBeVisible();
  await expect(stone(page, "kata-1")).toHaveAttribute("data-best", "3");
});
