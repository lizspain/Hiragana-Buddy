// Look & Write (docs/VOCAB-SPELLING-DESIGN.md): spell by tap and by drag, the
// finish sequence, and a whole clean game.

import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "./fixtures";

/** Turn on the grown-ups switch (practice word already played unless asked), then open stage 1A from the path. */
async function startGame(page: Page, settings: Record<string, unknown> = {}, results?: unknown[]) {
  await home(page, { vocabPracticeDone: true, ...settings }, results);
  await page.getByTestId("go-vocab").click();
  await stone(page, "1A").click({ force: true }); // it bobs, so never "stable"
  await expect(game(page)).toBeVisible();
}

const stone = (page: Page, id: string) => page.locator(`[data-testid=stone][data-set="${id}"]`);

async function home(page: Page, settings: Record<string, unknown>, results?: unknown[]) {
  await page.goto("/");
  await page.evaluate(async ({ patch, results }) => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open("hiragana-buddy");
      r.onupgradeneeded = () => r.result.createObjectStore("data");
      r.onsuccess = () => res(r.result);
      r.onerror = rej;
    });
    const tx = db.transaction("data", "readwrite");
    const st = tx.objectStore("data");
    const cur = await new Promise((r) => {
      const q = st.get("settings");
      q.onsuccess = () => r(q.result);
    });
    st.put({ ...(cur as object), ...patch }, "settings");
    if (results) st.put(results, "vocabResults");
    await new Promise((r) => (tx.oncomplete = r));
    db.close();
  }, { patch: settings, results });
  await page.reload();
}

const game = (page: Page) => page.getByTestId("vocab");
const tiles = (page: Page) => page.getByTestId("tiles");
/** A waiting tile with this kana. */
const tile = (page: Page, k: string) => tiles(page).locator(`.match-tile[data-kana="${k}"]:not(.gone)`).first();
const slot = (page: Page, i: number) => page.locator(`.vocab-slot[data-slot="${i}"]`);
const said = (page: Page) => page.evaluate(() => (window as unknown as { vocabSaid: string[] }).vocabSaid);

/** Wait for word `i` to be ready for input; returns its kana. */
async function ready(page: Page, i: number): Promise<string> {
  await expect(game(page)).toHaveAttribute("data-index", String(i), { timeout: 20_000 });
  await expect(game(page)).toHaveAttribute("data-state", "await", { timeout: 20_000 });
  return (await game(page).getAttribute("data-word"))!;
}

/** Drag a tile onto a slot with the mouse, in small steps like a finger. */
async function drag(page: Page, k: string, to: number) {
  const a = (await tile(page, k).boundingBox())!;
  const b = (await slot(page, to).boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
  await page.mouse.up();
}

/** Spell word `i` cleanly by taps, left to right. */
/** The current word's tiles in order (きゅ is one tile in きゅう; ゃ is its own in ちゃいろ). */
const wordTiles = async (page: Page) => (await game(page).getAttribute("data-tiles"))!.split(" ");

async function spellByTap(page: Page, i: number) {
  const word = await ready(page, i);
  for (const k of await wordTiles(page)) await tile(page, k).click();
  return word;
}

test("spell つき by tap: つ, き, then つき is said, and a gold pebble lands", async ({ page }) => {
  await startGame(page);
  for (let i = 0; i < 8; i++) {
    const word = await ready(page, i);
    if (word !== "つき") {
      for (const k of word) await tile(page, k).click();
      continue;
    }
    const before = (await said(page)).length;
    await tile(page, "つ").click();
    await expect(slot(page, 0)).toHaveClass(/filled/);
    await expect(slot(page, 1)).not.toHaveClass(/filled/);
    await tile(page, "き").click();
    await expect(game(page)).toHaveAttribute("data-state", "finish");
    // Each letter, left to right, then the whole word.
    await expect.poll(async () => (await said(page)).slice(before), { timeout: 10_000 }).toEqual(["つ", "き", "tsuki"]);
    await expect(page.locator(`.match-tray .slot >> nth=${i}`)).toHaveAttribute("data-clean", "true", { timeout: 10_000 });
    await expect(page.locator(".match-tray .slot").nth(i).locator(".pebble.gold")).toBeVisible();
    return;
  }
  throw new Error("つき never came up");
});

test("spell つき by drag, き first into the second slot", async ({ page }) => {
  await startGame(page);
  for (let i = 0; i < 8; i++) {
    const word = await ready(page, i);
    if (word !== "つき") {
      for (const k of word) await tile(page, k).click();
      continue;
    }
    await drag(page, "き", 1);
    await expect(slot(page, 1)).toHaveClass(/filled/);
    await expect(slot(page, 0)).not.toHaveClass(/filled/);
    await drag(page, "つ", 0);
    await expect(game(page)).toHaveAttribute("data-state", "finish");
    await expect(page.locator(".match-tray .slot").nth(i)).toHaveAttribute("data-clean", "true", { timeout: 10_000 });
    return;
  }
  throw new Error("つき never came up");
});

test("layout: home is alone in the top bar, the tray under it; the play button sits at the picture's lower right and says the word", async ({ page }) => {
  await startGame(page);
  await ready(page, 0);
  const homeBtn = (await page.getByRole("button", { name: "Home" }).boundingBox())!;
  const tray = (await page.getByTestId("tray").boundingBox())!;
  expect(homeBtn.width).toBe(64);
  expect(homeBtn.x).toBeLessThan(40); // top left
  // The tray is under the top bar, at least 8px clear of home's raised edge and shadow (10px below its box).
  expect(tray.y).toBeGreaterThanOrEqual(homeBtn.y + homeBtn.height + 10 + 8);
  await expect(page.locator(".topbar")).not.toContainText(/./); // nothing but the icon button
  await expect(page.locator(".topbar button")).toHaveCount(1);
  const pic = (await page.getByTestId("picture").boundingBox())!;
  const say = (await page.getByTestId("speaker").boundingBox())!;
  expect(say.x + say.width / 2).toBeGreaterThan(pic.x + pic.width); // its middle is past the picture's right edge
  expect(say.y + say.height).toBeGreaterThan(pic.y + pic.height * 0.75); // at the bottom
  expect(say.x + say.width).toBeLessThanOrEqual(page.viewportSize()!.width); // and on screen
  const before = (await said(page)).length;
  await page.getByTestId("speaker").click();
  await expect.poll(async () => (await said(page)).length).toBeGreaterThan(before);
});

test("a wobbly tap is a tap: a short slide (even off the tile) places the tile; a long one dropped nowhere doesn't", async ({ page }) => {
  await startGame(page);
  const word = await ready(page, 0);
  const wobble = async (k: string, dx: number, dy: number) => {
    await tile(page, k).click({ trial: true }); // waits until it is still
    const a = (await tile(page, k).boundingBox())!;
    await page.mouse.move(a.x + a.width / 2, a.y + a.height - 6);
    await page.mouse.down();
    await page.mouse.move(a.x + a.width / 2 + dx, a.y + a.height - 6 + dy, { steps: 5 });
    await page.mouse.up();
  };
  // 25 px down and sideways: past the pick-up distance and off the tile, still a tap.
  await wobble(word[0], 10, 23);
  await expect(slot(page, 0)).toHaveClass(/filled/);
  if (word.length > 1) {
    // A real slide well away from every slot: nothing placed, nothing counted.
    await wobble(word[1], 120, 60);
    await expect(slot(page, 1)).not.toHaveClass(/filled/);
    await expect(game(page)).toHaveAttribute("data-state", "await");
  }
});

test("a wrong tile wiggles back and the word is said again; a drag dropped nowhere costs nothing", async ({ page }) => {
  await startGame(page);
  const word = await ready(page, 0);
  const extra = (await tiles(page).locator(".match-tile").evaluateAll((els, w) => els.map((e) => (e as HTMLElement).dataset.kana!).find((k) => !w.includes(k)), word))!;
  // Dropped far from any slot: slides back, still clean.
  const a = (await tile(page, extra).boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2, a.y - 400, { steps: 8 });
  await page.mouse.move(5, 5, { steps: 4 });
  await page.mouse.up();
  await expect(game(page)).toHaveAttribute("data-state", "await");
  // Tapped: wrong, the word is said again, then it's ready again.
  const before = (await said(page)).length;
  await tile(page, extra).click();
  await expect(game(page)).toHaveAttribute("data-state", /wrong|prompt/);
  await expect.poll(async () => (await said(page)).length).toBeGreaterThan(before);
  await expect(game(page)).toHaveAttribute("data-state", "await", { timeout: 10_000 });
  await expect(page.locator(".vocab-slot.filled")).toHaveCount(0);
  for (const k of word) await tile(page, k).click();
  await expect(page.locator(".match-tray .slot").first()).toHaveAttribute("data-clean", "false", { timeout: 15_000 });
});

test("a wrong tile let go before it reaches the slots costs nothing; let go right over a slot it counts", async ({ page }) => {
  await startGame(page);
  const word = await ready(page, 0);
  const extra = (await tiles(page).locator(".match-tile").evaluateAll((els, w) => els.map((e) => (e as HTMLElement).dataset.kana!).find((k) => !w.includes(k)), word))!;
  const dragTo = async (x: number, y: number) => {
    await tile(page, extra).click({ trial: true }); // waits until it is still
    const a = (await tile(page, extra).boundingBox())!;
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(x, y, { steps: 10 });
    await page.mouse.up();
  };
  const s0 = (await slot(page, 0).boundingBox())!;
  const a = (await tile(page, extra).boundingBox())!;
  // Just under the slot row, inside the generous reach but not over the slot.
  await dragTo(s0.x + s0.width / 2, s0.y + s0.height + s0.width * 0.25);
  await expect(page.locator(".vocab-slot.filled")).toHaveCount(0);
  await expect(game(page)).toHaveAttribute("data-state", "await");
  // A short drag that comes back near where it started: not a wrong tap either.
  await dragTo(a.x + a.width / 2 + 5, a.y + a.height / 2 - 24);
  await expect(game(page)).toHaveAttribute("data-state", "await");
  // Neither said the word again (a wrong tile does).
  const before = (await said(page)).length;
  await page.waitForTimeout(400);
  expect((await said(page)).length).toBe(before);
  // Spelled now, the word is still clean.
  for (const k of word) await tile(page, k).click();
  await expect(page.locator(".match-tray .slot").first()).toHaveAttribute("data-clean", "true", { timeout: 15_000 });
});

test("a wrong tile dropped right on a slot counts", async ({ page }) => {
  await startGame(page);
  const word = await ready(page, 0);
  const extra = (await tiles(page).locator(".match-tile").evaluateAll((els, w) => els.map((e) => (e as HTMLElement).dataset.kana!).find((k) => !w.includes(k)), word))!;
  await drag(page, extra, 0);
  await expect(game(page)).toHaveAttribute("data-state", /wrong|prompt/);
  await expect(game(page)).toHaveAttribute("data-state", "await", { timeout: 10_000 });
  for (const k of word) await tile(page, k).click();
  await expect(page.locator(".match-tray .slot").first()).toHaveAttribute("data-clean", "false", { timeout: 15_000 });
});

test("three wrong tiles make the next letter glow", async ({ page }) => {
  await startGame(page);
  const word = await ready(page, 0);
  const extra = (await tiles(page).locator(".match-tile").evaluateAll((els, w) => els.map((e) => (e as HTMLElement).dataset.kana!).find((k) => !w.includes(k)), word))!;
  for (let n = 0; n < 3; n++) {
    await expect(game(page)).toHaveAttribute("data-state", "await", { timeout: 10_000 });
    await tile(page, extra).click();
  }
  await expect(tiles(page).locator(".glow")).toHaveCount(1);
  await expect(tiles(page).locator(".glow")).toHaveAttribute("data-kana", word[0]);
});

test("taps while the word is being said do nothing", async ({ page }) => {
  await startGame(page);
  await expect(game(page)).toHaveAttribute("data-state", "prompt");
  const word = (await game(page).getAttribute("data-word"))!;
  await tile(page, word[0]).click();
  await expect(page.locator(".vocab-slot.filled")).toHaveCount(0);
});

test("a game of 8 clean words shows 3 stars", async ({ page }) => {
  test.setTimeout(120_000);
  await startGame(page);
  for (let i = 0; i < 8; i++) await spellByTap(page, i);
  await expect(game(page)).toHaveAttribute("data-state", "results", { timeout: 20_000 });
  await expect(game(page)).toHaveAttribute("data-stars", "3");
  await expect(game(page)).toHaveAttribute("data-clean", "8");
  await expect(page.locator(".pebble.gold")).toHaveCount(8);
  await expect(page.getByRole("button", { name: "Go on" })).toBeVisible({ timeout: 10_000 });
});

/** Open a stage directly (the path that leads to it comes in milestone 4). */
async function startStage(page: Page, stageId: string) {
  await startGame(page);
  await page.evaluate((id) => (window as unknown as { hbNav: { vocab(id: string): void } }).hbNav.vocab(id), stageId);
  await expect(game(page)).toHaveAttribute("data-stage", stageId);
}

const readStore = (page: Page, key: string) =>
  page.evaluate(
    (k) =>
      new Promise<unknown>((res) => {
        const r = indexedDB.open("hiragana-buddy");
        r.onsuccess = () => {
          const q = r.result.transaction("data").objectStore("data").get(k);
          q.onsuccess = () => {
            res(q.result);
            r.result.close();
          };
        };
      }),
    key,
  );

test("stage 2B: はし shows both pictures and says bridge then chopsticks, at the prompt and the finish; the game is saved", async ({ page }) => {
  test.setTimeout(150_000);
  await startStage(page, "2B");
  let sawHashi = false;
  for (let i = 0; i < 8; i++) {
    const word = await ready(page, i);
    if (word !== "はし") {
      for (const k of word) await tile(page, k).click();
      continue;
    }
    sawHashi = true;
    const pics = page.locator(".vocab-picture");
    await expect(pics).toHaveCount(2);
    await expect(pics.nth(0)).toHaveAttribute("data-sense", "bridge");
    await expect(pics.nth(1)).toHaveAttribute("data-sense", "chopsticks");
    // The prompt has just said both, bridge first.
    expect((await said(page)).slice(-2)).toEqual(["hashi-bridge", "hashi-chopsticks"]);
    // A free replay lights each picture while its word plays.
    await page.getByTestId("picture").click();
    await expect(page.locator('.vocab-picture.lit[data-sense="bridge"]')).toBeVisible();
    await expect(page.locator('.vocab-picture.lit[data-sense="chopsticks"]')).toBeVisible({ timeout: 5_000 });
    await expect(game(page)).toHaveAttribute("data-state", "await", { timeout: 10_000 });
    const before = (await said(page)).length;
    await tile(page, "は").click();
    await tile(page, "し").click();
    await expect.poll(async () => (await said(page)).slice(before), { timeout: 15_000 }).toEqual(["は", "し", "hashi-bridge", "hashi-chopsticks"]);
  }
  expect(sawHashi).toBe(true);
  await expect(game(page)).toHaveAttribute("data-state", "results", { timeout: 20_000 });
  await expect(game(page)).toHaveAttribute("data-stars", "3");
  await expect.poll(() => readStore(page, "vocabResults")).toEqual([expect.objectContaining({ profileId: "p1", stageId: "2B", cleanWords: 8, stars: 3 })]);
});

test("home leaves at once; the same stage carries on where it stopped, even after the app is closed", async ({ page }) => {
  await startGame(page);
  const firstWord = await spellByTap(page, 0);
  const word = await ready(page, 1);
  const extra = (await tiles(page).locator(".match-tile").evaluateAll((els, w) => els.map((e) => (e as HTMLElement).dataset.kana!).find((k) => !w.includes(k)), word))!;
  await tile(page, extra).click(); // a wrong tile on word 2, then leave
  await expect(game(page)).toHaveAttribute("data-state", "await", { timeout: 10_000 });
  await page.getByRole("button", { name: "Home" }).click();
  await expect(page.locator(".modal-back")).toHaveCount(0); // no question asked
  await expect(page.getByTestId("go-vocab")).toBeVisible();
  expect(await readStore(page, "vocabResults")).toBeUndefined(); // not a finished game
  await page.reload(); // closed and opened again
  await page.getByTestId("go-vocab").click();
  await stone(page, "1A").click({ force: true });
  expect(await ready(page, 1)).toBe(word); // the same word, after the same first one
  await expect(page.locator(".match-tray .slot").first()).toHaveAttribute("data-clean", "true");
  await expect(page.locator(".match-tray .pebble")).toHaveCount(1);
  expect(firstWord).not.toBe(word);
  // Word 2 already had a wrong tile: spelled now, its pebble is not gold.
  for (const k of word) await tile(page, k).click();
  await expect(page.locator(".match-tray .slot").nth(1)).toHaveAttribute("data-clean", "false", { timeout: 15_000 });
});

// ---------- the stage path ----------

const result = (stageId: string, stars: 1 | 2 | 3) => ({ profileId: "p1", stageId, playedAt: `2026-11-2${stars}T00:00:00.000Z`, cleanWords: stars === 3 ? 8 : 4, stars });

test("the path: 1A open from the start, each stone shows its first picture, the rest closed", async ({ page }) => {
  await home(page, { vocabPracticeDone: true });
  await page.getByTestId("go-vocab").click();
  await expect(page.getByTestId("vocab-path")).toBeVisible();
  await expect(stone(page, "1A")).toHaveAttribute("data-open", "true");
  for (const id of ["1B", "2A", "2B"]) {
    await expect(stone(page, id)).toHaveAttribute("data-open", "false");
    await expect(stone(page, id)).toBeHidden(); // not on the path until the stage before has 2 stars
  }
  await expect(stone(page, "1A").locator("img.stone-picture")).toHaveAttribute("src", "vocab/te.webp");
  await expect(stone(page, "2A").locator("img.stone-picture")).toHaveAttribute("src", "vocab/ha.webp"); // there, though hidden
  await expect(stone(page, "1A").locator(".star:not(.ghost)")).toHaveCount(0); // no stars yet, no outlines
});

test("a game of 8 clean words opens 1B: Go on, its stars fly onto 1A, 1B flips open", async ({ page }) => {
  test.setTimeout(120_000);
  await startGame(page);
  for (let i = 0; i < 8; i++) await spellByTap(page, i);
  await expect(game(page)).toHaveAttribute("data-stars", "3", { timeout: 20_000 });
  await page.getByRole("button", { name: "Go on" }).click({ timeout: 10_000 });
  const path = page.getByTestId("vocab-path");
  await expect(path).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
  await expect(stone(page, "1A")).toHaveAttribute("data-best", "3");
  await expect(stone(page, "1A").locator(".stone-stars .star.on")).toHaveCount(3);
  await expect(stone(page, "1B")).toHaveAttribute("data-open", "true");
  await expect(stone(page, "1B")).toBeVisible(); // appeared on the path
  await expect(stone(page, "1B")).toHaveClass(/current/);
  await expect(stone(page, "2A")).toBeHidden();
  // 3 stars: 1A's golden stone comes out beside it.
  await expect(page.locator('[data-testid=gold-stone][data-set="gold:1A"]')).toBeVisible();
  await expect(page.locator('[data-testid=gold-stone][data-set="gold:1B"]')).toBeHidden();
});

test("a best below 2 stars keeps the next stage closed, and shows only the stars earned", async ({ page }) => {
  await home(page, { vocabPracticeDone: true }, [result("1A", 1)]);
  await page.getByTestId("go-vocab").click();
  await expect(stone(page, "1A").locator(".stone-stars .star")).toHaveCount(1);
  await expect(stone(page, "1B")).toBeHidden();
});

test("2 stars are enough to open the next stage (Liz, Dec 6)", async ({ page }) => {
  await home(page, { vocabPracticeDone: true }, [result("1A", 2)]);
  await page.getByTestId("go-vocab").click();
  await expect(stone(page, "1B")).toHaveAttribute("data-open", "true");
  await expect(stone(page, "1B")).toHaveClass(/current/);
  await expect(stone(page, "2A")).toBeHidden();
});

test("grown-ups: Unlock whole path opens every stage; off again closes the unearned ones and keeps stars", async ({ page }) => {
  await home(page, { vocabPracticeDone: true }, [result("1A", 3), result("2A", 1)]);
  await page.getByRole("button", { name: /Settings/ }).focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("Enter"); // the hold gate's keyboard route
  const card = page.getByTestId("vocab-card");
  await card.getByRole("checkbox", { name: /Unlock whole path/ }).check();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByTestId("go-vocab").click();
  for (const id of ["1A", "1B", "2A", "2B"]) await expect(stone(page, id)).toBeVisible();
  await page.getByRole("button", { name: "Home" }).click();

  await page.getByRole("button", { name: /Settings/ }).focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("Enter");
  await page.getByTestId("vocab-card").getByRole("checkbox", { name: /Unlock whole path/ }).uncheck();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByTestId("go-vocab").click();
  await expect(stone(page, "1B")).toHaveAttribute("data-open", "true"); // earned: 1A has 3 stars
  await expect(stone(page, "2A")).toBeHidden();
  await expect(stone(page, "2B")).toBeHidden();
  await expect(stone(page, "2A")).toHaveAttribute("data-best", "1"); // stars kept
});

test("first visit: the practice word つき, with a hand showing tap then drag; unscored; then the game", async ({ page }) => {
  test.setTimeout(90_000);
  await startGame(page, { vocabPracticeDone: false });
  await expect(game(page)).toHaveAttribute("data-practice", "true");
  await expect(game(page)).toHaveAttribute("data-word", "つき");
  await expect(game(page)).toHaveAttribute("data-state", "await", { timeout: 15_000 });
  await expect(game(page)).toHaveAttribute("data-hand", "tap");
  await expect(page.locator(".vocab-hand.show")).toBeVisible();
  await tile(page, "つ").click();
  await expect(game(page)).toHaveAttribute("data-hand", "drag", { timeout: 5_000 });
  await expect(page.locator(".vocab-hand.show")).toBeVisible();
  await drag(page, "き", 1);
  await expect(game(page)).toHaveAttribute("data-practice", "false", { timeout: 20_000 });
  await expect(page.locator(".match-tray .pebble")).toHaveCount(0); // the practice word earns no pebble
  await ready(page, 0); // the real game's first word
  // Only once.
  await page.getByRole("button", { name: "Home" }).click();
  await page.getByTestId("go-vocab").click();
  await stone(page, "1A").click({ force: true });
  await expect(game(page)).toHaveAttribute("data-practice", "false");
});

test("reduced motion: a finished word glows and fades instead of bouncing and spraying stars", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await startGame(page);
  await page.evaluate(() => {
    const w = window as unknown as { bursts: number };
    w.bursts = 0;
    new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => (n as Element).classList?.contains("page-burst") && w.bursts++))).observe(document.body, { childList: true });
  });
  await spellByTap(page, 0);
  await expect(page.getByTestId("picture")).toHaveClass(/glow-fade/, { timeout: 10_000 });
  await expect(page.locator(".match-tray .slot").first()).toHaveAttribute("data-clean", "true", { timeout: 10_000 });
  expect(await page.evaluate(() => (window as unknown as { bursts: number }).bursts)).toBe(0);
});

test("every word has its picture: all 121 files load at 512 px", async ({ page }) => {
  await startGame(page);
  const files = JSON.parse(readFileSync(fileURLToPath(new URL("../data/vocab-words.json", import.meta.url)), "utf8")).words.flatMap(
    (w: { senses: { picture: string }[] }) => w.senses.map((s) => s.picture),
  ) as string[];
  expect(files).toHaveLength(121); // 33 class pictures, 16 shapes and animals, 9 colour splats, 10 number blocks, 53 newsletter pictures
  const sizes = await page.evaluate(
    (fs) =>
      Promise.all(
        fs.map(
          (f) =>
            new Promise<number>((res) => {
              const img = new Image();
              img.onload = () => res(img.naturalWidth);
              img.onerror = () => res(0);
              img.src = "vocab/" + f;
            }),
        ),
      ),
    files,
  );
  expect(sizes).toEqual(files.map(() => 512));
});

// ---------- theme stages: Colours, Shapes, Animals (docs/VOCAB-SPELLING-DESIGN.md "Expansion stages") ----------

const CLASS_DONE = ["1A", "1B", "2A"].map((id) => result(id, 3));

test("theme stages are hidden until 2B has 2 stars, then follow it as four stones along the path", async ({ page }) => {
  await home(page, { vocabPracticeDone: true }, [...CLASS_DONE, result("2B", 1)]);
  await page.getByTestId("go-vocab").click();
  for (const id of ["colours", "shapes", "animals", "numbers"]) await expect(stone(page, id)).toBeHidden();

  await home(page, { vocabPracticeDone: true }, [...CLASS_DONE, result("2B", 2)]);
  await page.getByTestId("go-vocab").click();
  const boxes = [];
  for (const id of ["colours", "shapes", "animals", "numbers"]) {
    await expect(stone(page, id)).toBeVisible();
    await expect(stone(page, id)).toHaveAttribute("data-open", "true");
    boxes.push((await stone(page, id).boundingBox())!);
  }
  // One after another down the path, below 2B, like the class stones (Liz: not side by side).
  const b2 = (await stone(page, "2B").boundingBox())!;
  const tops = [b2, ...boxes].map((b) => b.y);
  for (let i = 1; i < tops.length; i++) expect(tops[i]).toBeGreaterThan(tops[i - 1] + b2.height * 0.8);
  for (const b of boxes) expect(b.x + b.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await expect(stone(page, "colours").locator("img.stone-picture")).toHaveAttribute("src", "vocab/aka.svg");
  await expect(stone(page, "colours")).toHaveClass(/current/); // the mascot waits on the first theme stone
});

test("a clean game of 2B opens the branch: all four theme stones appear and the mascot hops on", async ({ page }) => {
  test.setTimeout(150_000);
  await home(page, { vocabPracticeDone: true }, CLASS_DONE);
  await page.getByTestId("go-vocab").click();
  await stone(page, "2B").click({ force: true });
  for (let i = 0; i < 8; i++) await spellByTap(page, i);
  await expect(game(page)).toHaveAttribute("data-stars", "3", { timeout: 20_000 });
  await page.getByRole("button", { name: "Go on" }).click({ timeout: 10_000 });
  await expect(page.getByTestId("vocab-path")).toHaveAttribute("data-ready", "true", { timeout: 30_000 });
  for (const id of ["colours", "shapes", "animals", "numbers"]) await expect(stone(page, id)).toBeVisible();
  await expect(stone(page, "colours")).toHaveClass(/current/);
});

test("Colours: a 4-kana word shows 4 slots and 5 tiles, all on screen, and spells like any other", async ({ page }) => {
  test.setTimeout(150_000);
  await home(page, { vocabPracticeDone: true }, [...CLASS_DONE, result("2B", 3)]);
  await page.getByTestId("go-vocab").click();
  await stone(page, "colours").click({ force: true });
  await expect(game(page)).toBeVisible();
  let long = 0;
  for (let i = 0; i < 9; i++) {
    const word = await ready(page, i);
    if (word.length === 4) {
      long++;
      await expect(page.locator(".vocab-slot")).toHaveCount(4);
      await expect(tiles(page).locator(".match-tile:not(.gone)")).toHaveCount(5);
      for (const t of await tiles(page).locator(".match-tile").all()) await expect(t).toBeInViewport({ ratio: 1 });
      for (let k = 0; k < 4; k++) await expect(slot(page, k)).toBeInViewport({ ratio: 1 });
    }
    for (const k of word) await tile(page, k).click();
  }
  expect(long).toBe(3); // ちゃいろ, むらさき and おれんじ
  await expect(game(page)).toHaveAttribute("data-stars", "3", { timeout: 20_000 });
});

test("Numbers: 10 block pictures, きゅ and じゅ as joined tiles, a 10-pebble tray, 3 stars when all clean", async ({ page }) => {
  test.setTimeout(150_000);
  await home(page, { vocabPracticeDone: true }, [...CLASS_DONE, result("2B", 3)]);
  await page.getByTestId("go-vocab").click();
  await expect(stone(page, "numbers").locator("img.stone-picture")).toHaveAttribute("src", "vocab/juu.svg"); // ten blocks: one alone is a speck
  await stone(page, "numbers").click({ force: true });
  await expect(game(page)).toBeVisible();
  await expect(page.locator(".match-tray .slot")).toHaveCount(10);
  for (const s of await page.locator(".match-tray .slot").all()) await expect(s).toBeInViewport({ ratio: 1 });
  const joined: string[] = [];
  for (let i = 0; i < 10; i++) {
    await ready(page, i);
    for (const k of await wordTiles(page)) {
      if (k.length > 1) {
        joined.push(k);
        await expect(page.locator(".vocab-slot")).toHaveCount(2);
        // Both glyphs are drawn on the one tile.
        expect(await tile(page, k).locator("path").count()).toBeGreaterThan(3);
        await expect(tile(page, k)).toBeInViewport({ ratio: 1 });
      }
      await tile(page, k).click();
    }
  }
  expect(joined.sort()).toEqual(["きゅ", "じゅ"]);
  await expect(game(page)).toHaveAttribute("data-stars", "3", { timeout: 20_000 });
});

// ---------- newsletter stages (docs/VOCAB-SPELLING-DESIGN.md "Newsletter stages") ----------

test("newsletter stages: Body opens after 2B, a 5-kana word shows 6 tiles that all fit, and たこ shows both pictures", async ({ page }) => {
  test.setTimeout(150_000);
  await home(page, { vocabPracticeDone: true }, [...CLASS_DONE, result("2B", 3)]);
  await page.getByTestId("go-vocab").click();
  await expect(stone(page, "body")).toHaveAttribute("data-open", "true");
  await expect(stone(page, "food")).toBeHidden();
  await stone(page, "body").click({ force: true });
  await expect(game(page)).toBeVisible();
  let long = 0;
  for (let i = 0; i < 8; i++) {
    await ready(page, i);
    const word = await wordTiles(page);
    if (word.length === 5) {
      long++;
      await expect(tiles(page).locator(".match-tile:not(.gone)")).toHaveCount(6);
      for (const t of await tiles(page).locator(".match-tile").all()) await expect(t).toBeInViewport({ ratio: 1 });
      for (let k = 0; k < 5; k++) await expect(slot(page, k)).toBeInViewport({ ratio: 1 });
    }
    for (const k of word) await tile(page, k).click();
  }
  expect(long).toBe(3); // おかあさん, おとうさん, あかちゃん
  await expect(game(page)).toHaveAttribute("data-stars", "3", { timeout: 20_000 });

  await home(page, { vocabPracticeDone: true, vocabUnlockPath: true });
  await page.getByTestId("go-vocab").click();
  await stone(page, "friends").click({ force: true });
  for (let i = 0; i < 9; i++) {
    await ready(page, i);
    if ((await game(page).getAttribute("data-word")) === "たこ") {
      await expect(page.locator(".vocab-pictures img")).toHaveCount(2);
      return;
    }
    for (const k of await wordTiles(page)) await tile(page, k).click();
  }
  throw new Error("たこ never came up");
});

test("winter stage: opens after Friends; ろっかっけい is 4 slots and 5 tiles, each small っ on its kana's tile; its golden stone plays it", async ({ page }) => {
  test.setTimeout(150_000);
  const before = [...CLASS_DONE, result("2B", 3), ...["body", "food", "sizes", "fall"].map((id) => result(id, 3))];
  await home(page, { vocabPracticeDone: true }, [...before, result("friends", 1)]);
  await page.getByTestId("go-vocab").click();
  await expect(stone(page, "friends")).toHaveAttribute("data-open", "true");
  await expect(stone(page, "winter")).toBeHidden();

  await home(page, { vocabPracticeDone: true }, [...before, result("friends", 2)]);
  await page.getByTestId("go-vocab").click();
  await expect(stone(page, "winter")).toHaveAttribute("data-open", "true");
  await expect(stone(page, "winter").locator("img.stone-picture")).toHaveAttribute("src", "vocab/e.webp");
  await expect(goldStone(page, "winter")).toBeHidden();
  await stone(page, "winter").click({ force: true });
  await expect(game(page)).toBeVisible();
  const widths: number[] = [];
  const seen: Record<string, string[]> = {};
  for (let i = 0; i < 9; i++) {
    const word = await ready(page, i);
    const ts = await wordTiles(page);
    seen[word] = ts;
    const plain = (await tiles(page).locator(".match-tile:not(.wide)").first().boundingBox())!;
    widths.push(plain.width);
    if (word === "ろっかっけい") {
      await expect(page.locator(".vocab-slot")).toHaveCount(4);
      await expect(tiles(page).locator(".match-tile:not(.gone)")).toHaveCount(5);
      for (const t of await tiles(page).locator(".match-tile").all()) await expect(t).toBeInViewport({ ratio: 1 });
      for (let k = 0; k < 4; k++) await expect(slot(page, k)).toBeInViewport({ ratio: 1 });
      // A kana with its small っ is a wide tile: as tall as the others, 1.45 times as wide, and its
      // letters the size of theirs (ろ and っ have one stroke each).
      const wide = (await tile(page, "ろっ").boundingBox())!;
      expect(wide.height).toBeCloseTo(plain.height, 0);
      expect(wide.width / plain.width).toBeCloseTo(1.45, 1);
      expect(await tile(page, "ろっ").locator("svg path").count()).toBe(2);
      const letter = (t: string, i: number) => tile(page, t).locator("svg path").nth(i).evaluate((p) => p.getBoundingClientRect().height / (p as SVGGraphicsElement).getBBox().height);
      expect(await letter("ろっ", 0)).toBeCloseTo(await letter("け", 0), 1); // screen px per stroke-data unit
      // … and the two letters don't touch.
      const gap = await tile(page, "かっ").locator("svg path").evaluateAll((ps) => {
        const r = ps.map((p) => p.getBoundingClientRect());
        return r[r.length - 1].left - Math.max(...r.slice(0, -1).map((x) => x.right));
      });
      expect(gap).toBeGreaterThan(plain.width * 0.06);
      // Empty slots are all square, so their shape never shows which tile goes where (Liz, Dec 31 2026) …
      await expect(page.locator(".vocab-slot.wide")).toHaveCount(0);
      const slotW = await page.locator(".vocab-slot").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
      expect(Math.max(...slotW) - Math.min(...slotW)).toBeLessThan(1);
      expect(slotW[0]).toBeCloseTo(plain.width, 0);
      // … and a slot turns wide only when its wide tile lands.
      await tile(page, "ろっ").click();
      await expect(page.locator(".vocab-slot.wide")).toHaveCount(1);
      await expect(slot(page, 0)).toHaveClass(/wide/);
      expect((await slot(page, 0).boundingBox())!.width).toBeCloseTo(wide.width, 0);
      for (const k of ts.slice(1)) await tile(page, k).click();
      await expect(page.locator(".vocab-slot.wide")).toHaveCount(2);
      await expect.poll(() => said(page), { timeout: 10_000 }).toEqual(expect.arrayContaining(["ろっ", "かっ", "け", "い"]));
    } else for (const k of ts) await tile(page, k).click();
  }
  expect(seen["ろっかっけい"]).toEqual(["ろっ", "かっ", "け", "い"]);
  expect(seen["がっこう"]).toEqual(["がっ", "こ", "う"]);
  // Every word of the stage shares one plain-tile size.
  expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(1);
  await expect(game(page)).toHaveAttribute("data-stars", "3", { timeout: 20_000 });

  // Its golden stone comes out at 3 stars and plays the same words from memory.
  await home(page, { vocabPracticeDone: true }, [...before, result("friends", 3), result("winter", 3)]);
  await page.getByTestId("go-vocab").click();
  await goldStone(page, "winter").click();
  await expect(game(page)).toHaveAttribute("data-gold", "true");
  await expect(game(page)).toHaveAttribute("data-stage", "winter");
  await ready(page, 0);
  await expect(page.getByTestId("speaker")).toHaveCount(0);
  for (const k of await wordTiles(page)) await tile(page, k).click();
  await expect.poll(async () => Object.keys(((await readStore(page, "inProgress")) ?? {}) as object)).toContain("p1:vocab:gold:winter");
});

test("Fall: はっぱ and ねっこ carry their small っ on a wide tile, and spell in 2 tiles", async ({ page }) => {
  test.setTimeout(150_000);
  await home(page, { vocabPracticeDone: true, vocabUnlockPath: true });
  await page.getByTestId("go-vocab").click();
  await stone(page, "fall").click({ force: true });
  const seen: Record<string, string[]> = {};
  for (let i = 0; i < 8; i++) {
    const word = await ready(page, i);
    const ts = await wordTiles(page);
    seen[word] = ts;
    if (word === "はっぱ" || word === "ねっこ") {
      await expect(page.locator(".vocab-slot")).toHaveCount(2);
      await expect(tiles(page).locator(".match-tile.wide")).toHaveCount(1); // the extra is never wide
      await expect(page.locator(".vocab-slot.wide")).toHaveCount(0); // both empty slots are square
      for (const t of await tiles(page).locator(".match-tile").all()) await expect(t).toBeInViewport({ ratio: 1 });
    }
    for (const k of ts) await tile(page, k).click();
  }
  expect(seen["はっぱ"]).toEqual(["はっ", "ぱ"]);
  expect(seen["ねっこ"]).toEqual(["ねっ", "こ"]);
  await expect(game(page)).toHaveAttribute("data-stars", "3", { timeout: 20_000 });
});

test("Android-sized fingertips tap tiles, and a thumb resting on a tile doesn't block the next tap", async ({ page }) => {
  await startGame(page);
  let i = 0;
  await ready(page, i);
  while ((await wordTiles(page)).length < 2) {
    await spellByTap(page, i);
    await ready(page, ++i);
  }
  const want = await wordTiles(page);
  const cdp = await page.context().newCDPSession(page);
  const at = async (k: string) => {
    const b = (await tile(page, k).boundingBox())!;
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  // A firm fingertip on Android reports 40-60 px across; it used to read as a palm.
  const a = await at(want[0]);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...a, radiusX: 26, radiusY: 26, id: 1 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(slot(page, 0)).toHaveClass(/filled/);
  // A thumb rests on a tile the word doesn't need next; a moment later a finger taps the right one.
  const rest = tiles(page).locator(`.match-tile:not(.gone):not([data-kana="${want[1]}"])`).first();
  const rb = (await rest.boundingBox())!;
  const thumb = { x: rb.x + rb.width / 2, y: rb.y + rb.height / 2, radiusX: 20, radiusY: 20, id: 2 };
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [thumb] });
  await page.waitForTimeout(600);
  const f = { ...(await at(want[1])), radiusX: 8, radiusY: 8, id: 3 };
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [thumb, f] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); // both lift
  await expect(slot(page, 1)).toHaveClass(/filled/);
  await page.waitForTimeout(300);
  await expect(rest).not.toHaveClass(/wiggle/); // the thumb's lift counts for nothing
});

// ---------- golden stones (Liz, Dec 6 2026) ----------

const goldStone = (page: Page, id: string) => page.locator(`[data-testid=gold-stone][data-set="gold:${id}"]`);

test("golden stones: hidden until their stage has 3 stars, then at its right", async ({ page }) => {
  await home(page, { vocabPracticeDone: true }, [result("1A", 2)]);
  await page.getByTestId("go-vocab").click();
  await expect(stone(page, "1B")).toBeVisible();
  await expect(goldStone(page, "1A")).toBeHidden();

  await home(page, { vocabPracticeDone: true }, [result("1A", 3)]);
  await page.getByTestId("go-vocab").click();
  await expect(goldStone(page, "1A")).toBeVisible();
  await expect(goldStone(page, "1A")).toHaveAttribute("data-open", "true");
  await expect(goldStone(page, "1B")).toBeHidden();
  const a = (await stone(page, "1A").boundingBox())!;
  const g = (await goldStone(page, "1A").boundingBox())!;
  expect(g.x).toBeGreaterThan(a.x + a.width - 2); // at its right
  expect(Math.abs(g.y + g.height / 2 - (a.y + a.height / 2))).toBeLessThan(a.height); // beside it
  // Whole on screen, even on a phone.
  expect(g.x + g.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await expect(goldStone(page, "1A")).not.toHaveClass(/wreathed/);
  await expect(stone(page, "1B")).toHaveClass(/current/); // the mascot stays on the main path
});

test("a golden game says no word until it's spelled: no play button, silent after a wrong tile, then letters and word", async ({ page }) => {
  await home(page, { vocabPracticeDone: true }, [result("1A", 3)]);
  await page.getByTestId("go-vocab").click();
  await goldStone(page, "1A").click();
  await expect(game(page)).toHaveAttribute("data-gold", "true");
  await expect(game(page)).toHaveAttribute("data-practice", "false");
  const word = await ready(page, 0);
  await expect(page.getByTestId("speaker")).toHaveCount(0);
  await page.getByTestId("picture").click(); // the picture says nothing either
  await page.waitForTimeout(400);
  expect(await said(page)).toEqual([]);
  // A wrong tile slides back and the word is still not said.
  const extra = (await tiles(page).locator(".match-tile").evaluateAll((els, w) => els.map((e) => (e as HTMLElement).dataset.kana!).find((k) => !w.includes(k)), word))!;
  await tile(page, extra).click();
  await expect(game(page)).toHaveAttribute("data-state", "await", { timeout: 10_000 });
  expect(await said(page)).toEqual([]);
  // Spelled: each letter, then the word, as its confirmation.
  const kana = await wordTiles(page);
  for (const k of kana) await tile(page, k).click();
  await expect.poll(() => said(page), { timeout: 10_000 }).toEqual(expect.arrayContaining([...kana]));
  await expect.poll(async () => (await said(page)).length, { timeout: 10_000 }).toBe(kana.length + 1);
  // Kept under the golden stone's own id, not the stage's.
  await expect.poll(async () => Object.keys(((await readStore(page, "inProgress")) ?? {}) as object)).toContain("p1:vocab:gold:1A");
});

test("3 stars on a golden stone: its stars fly in and a wreath of leaves grows round it", async ({ page }) => {
  test.setTimeout(150_000);
  await home(page, { vocabPracticeDone: true }, [result("1A", 3)]);
  await page.getByTestId("go-vocab").click();
  await goldStone(page, "1A").click();
  for (let i = 0; i < 8; i++) await spellByTap(page, i);
  await expect(game(page)).toHaveAttribute("data-stars", "3", { timeout: 20_000 });
  await expect.poll(() => readStore(page, "vocabResults")).toEqual(expect.arrayContaining([expect.objectContaining({ stageId: "gold:1A", stars: 3 })]));
  await page.getByRole("button", { name: "Go on" }).click({ timeout: 10_000 });
  await expect(page.getByTestId("vocab-path")).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
  await expect(goldStone(page, "1A")).toHaveAttribute("data-best", "3");
  await expect(goldStone(page, "1A")).toHaveClass(/wreathed/);
  await expect(goldStone(page, "1A").locator(".wreath")).toBeVisible();
  await expect(stone(page, "1A")).toHaveAttribute("data-best", "3"); // the stage's own stars untouched
  await expect(stone(page, "1A")).not.toHaveClass(/wreathed/);
});

test("2 stars on a golden stone: no wreath yet; the Unlock whole path switch brings every golden stone out", async ({ page }) => {
  await home(page, { vocabPracticeDone: true }, [result("1A", 3), result("gold:1A", 2)]);
  await page.getByTestId("go-vocab").click();
  await expect(goldStone(page, "1A")).toHaveAttribute("data-best", "2");
  await expect(goldStone(page, "1A").locator(".stone-stars .star")).toHaveCount(2);
  await expect(goldStone(page, "1A")).not.toHaveClass(/wreathed/);

  await home(page, { vocabPracticeDone: true, vocabUnlockPath: true }, []);
  await page.getByTestId("go-vocab").click();
  for (const id of ["1A", "2B", "colours", "friends"]) await expect(goldStone(page, id)).toHaveAttribute("data-open", "true");
});

test("wreathed golden stones overlap nothing and stay on screen, the mascot included", async ({ page }) => {
  const ids = ["1A", "1B", "2A", "2B", "colours", "shapes", "animals", "numbers", "body", "food", "sizes", "fall", "friends", "winter"];
  // Every golden stone wreathed; 2B unplayed so the mascot stands beside a golden stone (whole path unlocked).
  await home(page, { vocabPracticeDone: true, vocabUnlockPath: true }, ids.flatMap((id) => (id === "2B" ? [result(`gold:${id}`, 3)] : [result(id, 3), result(`gold:${id}`, 3)])));
  await page.getByTestId("go-vocab").click();
  await expect(page.locator(".stone.gold.wreathed")).toHaveCount(ids.length);
  await expect(stone(page, "2B")).toHaveClass(/current/);
  const report = await page.evaluate(() => {
    const els: { name: string; r: DOMRect; own: Element }[] = [];
    document.querySelectorAll(".trail .stone").forEach((b) => els.push({ name: (b as HTMLElement).dataset.set!, r: b.getBoundingClientRect(), own: b }));
    document.querySelectorAll(".trail .stone.wreathed .wreath").forEach((w) => els.push({ name: `wreath ${(w.parentElement as HTMLElement).dataset.set}`, r: w.getBoundingClientRect(), own: w.parentElement! }));
    const m = document.querySelector(".path-mascot")!;
    els.push({ name: "mascot", r: m.getBoundingClientRect(), own: m });
    const hit = (a: DOMRect, b: DOMRect) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    const overlaps: string[] = [];
    for (let i = 0; i < els.length; i++)
      for (let j = i + 1; j < els.length; j++) {
        const [a, b] = [els[i], els[j]];
        if (a.own === b.own) continue;
        if ([a.name, b.name].includes("mascot") && [a.name, b.name].includes("2B")) continue; // it stands on its stone
        if (hit(a.r, b.r)) overlaps.push(`${a.name} x ${b.name}`);
      }
    const offscreen = els.filter((e) => e.r.left < 0 || e.r.right > innerWidth).map((e) => e.name);
    return { overlaps, offscreen };
  });
  expect(report).toEqual({ overlaps: [], offscreen: [] });
});
