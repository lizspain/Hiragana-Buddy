// The sentence games (grades 2–3): Find & Fill and Line Up, behind their own
// grown-ups' switch (docs/SENTENCE-GAMES.md).

import type { Page } from "@playwright/test";
import { expect, setSettings, test } from "./fixtures";

test.describe.configure({ timeout: 150_000 });

const stone = (page: Page, id: string) => page.locator(`[data-testid=stone][data-set="${id}"]`);

async function openGame(page: Page, game: "fill" | "lineup", stage: string, settings: Record<string, unknown> = {}) {
  await page.goto("/");
  await setSettings(page, { sentenceGames: true, ...settings });
  await page.getByTestId(`go-${game}`).click();
  await expect(page.getByTestId(`${game}-path`)).toBeVisible();
  await stone(page, `${game}-${stage}`).click({ force: true }); // the current stone bobs
  await expect(page.getByTestId(game)).toBeVisible();
}

const awaitTurn = async (page: Page, game: string, index: number) => {
  await expect(page.getByTestId(game)).toHaveAttribute("data-index", String(index));
  await expect(page.getByTestId(game)).toHaveAttribute("data-state", "await", { timeout: 25_000 });
};

test("off by default; the grown-ups' switch puts both games on the home screen", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("go-vocab")).toBeVisible();
  await expect(page.getByTestId("go-fill")).toHaveCount(0);
  await expect(page.getByTestId("go-lineup")).toHaveCount(0);
  await page.getByRole("button", { name: /Settings/ }).focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("Enter"); // the hold gate's keyboard route
  const card = page.getByTestId("sentence-card");
  await card.getByText("Find & Fill and Line Up").click();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByTestId("go-fill")).toContainText("Find & Fill");
  await expect(page.getByTestId("go-lineup")).toContainText("Line Up");
});

test("Find & Fill: the right card every time fills 8 pebbles gold and earns 3 stars; stage 2 opens", async ({ page }) => {
  await openGame(page, "fill", "1");
  const fill = page.getByTestId("fill");
  for (let i = 0; i < 8; i++) {
    await awaitTurn(page, "fill", i);
    const answer = (await fill.getAttribute("data-answer"))!;
    await expect(page.getByTestId("choices").locator(".word-card")).toHaveCount(3);
    await page.getByTestId("choices").locator(`.word-card[data-word="${answer}"]`).click();
    await expect(page.getByTestId("gap")).toHaveClass(/filled/);
    await expect(page.locator(".slot.filled")).toHaveCount(i + 1, { timeout: 20_000 });
  }
  await expect(page.locator('.slot[data-clean="true"]')).toHaveCount(8);
  await expect(fill).toHaveAttribute("data-stars", "3", { timeout: 20_000 });
  await page.getByRole("button", { name: "Go on" }).click({ timeout: 15_000 });
  await expect(page.getByTestId("fill-path")).toBeVisible();
  await expect(stone(page, "fill-1")).toHaveAttribute("data-best", "3");
  await expect(stone(page, "fill-2")).toHaveAttribute("data-open", "true");
  await expect(stone(page, "lineup-1")).toHaveCount(0); // each game has its own path
});

test("Find & Fill: a wrong card only wiggles, and nothing is said again; the third makes the right one glow", async ({ page }) => {
  await openGame(page, "fill", "3", { sentenceUnlockPath: true });
  const fill = page.getByTestId("fill");
  await awaitTurn(page, "fill", 0);
  const answer = (await fill.getAttribute("data-answer"))!;
  const wrong = page.getByTestId("choices").locator(`.word-card:not([data-word="${answer}"])`);
  const said = () => page.evaluate(() => (window as unknown as { sentenceSaid: string[] }).sentenceSaid.length);
  const before = await said();
  for (let n = 0; n < 3; n++) {
    await wrong.nth(n % 2).click();
    await expect(fill).toHaveAttribute("data-state", "wrong");
    await awaitTurn(page, "fill", 0);
  }
  expect(await said()).toBe(before); // the sentence wasn't read again
  await expect(page.getByTestId("choices").locator(`.word-card[data-word="${answer}"]`)).toHaveClass(/glow/);
  await expect(page.locator(".wrong, .error, [data-testid=fail]")).toHaveCount(0);
  await page.getByTestId("choices").locator(`.word-card[data-word="${answer}"]`).click();
  await expect(page.locator('.slot[data-clean="false"]')).toHaveCount(1, { timeout: 20_000 });
});

test("Line Up: cards tapped in order build 5 sentences for 3 stars; a drag drops a card in its slot", async ({ page }) => {
  await openGame(page, "lineup", "1");
  const lineup = page.getByTestId("lineup");
  for (let i = 0; i < 5; i++) {
    await awaitTurn(page, "lineup", i);
    const words = (await lineup.getAttribute("data-sentence"))!.split(" ");
    for (let s = 0; s < words.length; s++) {
      const card = page.getByTestId("cards").locator(`.word-card[data-word="${words[s]}"]:not(.gone)`).first();
      if (i === 0 && s === words.length - 1) {
        // The last card of the first sentence goes by drag, not tap.
        const from = (await card.boundingBox())!;
        const to = (await page.locator(`.vocab-slot[data-slot="${s}"]`).boundingBox())!;
        await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
        await page.mouse.down();
        await page.mouse.move(from.x + from.width / 2, from.y - 30, { steps: 4 });
        await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
        await page.mouse.up();
      } else await card.click();
      await expect(page.locator(`.vocab-slot[data-slot="${s}"]`)).toHaveClass(/filled/);
    }
    await expect(page.locator(".slot.filled")).toHaveCount(i + 1, { timeout: 20_000 });
  }
  await expect(lineup).toHaveAttribute("data-stars", "3", { timeout: 20_000 });
  await page.getByRole("button", { name: "Go on" }).click({ timeout: 15_000 });
  await expect(stone(page, "lineup-1")).toHaveAttribute("data-best", "3");
});

test("Line Up: a card in the wrong place slides back and nothing is marked wrong", async ({ page }) => {
  await openGame(page, "lineup", "1");
  const lineup = page.getByTestId("lineup");
  await awaitTurn(page, "lineup", 0);
  const words = (await lineup.getAttribute("data-sentence"))!.split(" ");
  await page.getByTestId("cards").locator(`.word-card[data-word="${words[1]}"]`).click();
  await expect(page.locator('.vocab-slot[data-slot="0"]')).not.toHaveClass(/filled/);
  await expect(page.getByTestId("cards").locator(`.word-card[data-word="${words[1]}"]`)).toBeVisible();
  await awaitTurn(page, "lineup", 0);
});

for (const game of ["lineup", "fill"] as const)
  for (const stage of ["7", "8"])
    test(`${game} stage ${stage}'s longest sentences fit the screen: every slot and card is in view`, async ({ page }) => {
      await openGame(page, game, stage, { sentenceUnlockPath: true }); // seven cards a sentence
      await awaitTurn(page, game, 0);
      const vw = page.viewportSize()!;
      const row = game === "lineup" ? "cards" : "choices";
      for (const box of [...(await page.locator(".vocab-slot, [data-testid=sentence] .word-card").all()), ...(await page.getByTestId(row).locator(".word-card").all())]) {
        const b = (await box.boundingBox())!;
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width).toBeLessThanOrEqual(vw.width);
        expect(b.y + b.height).toBeLessThanOrEqual(vw.height);
        expect(b.height).toBeGreaterThanOrEqual(40); // big enough for a child's finger
      }
    });

test("Line Up says nothing of the sentence until it is built, and has no say-it-again button", async ({ page }) => {
  await openGame(page, "lineup", "5", { sentenceUnlockPath: true }); // five cards a sentence
  const lineup = page.getByTestId("lineup");
  const said = () => page.evaluate(() => (window as unknown as { sentenceSaid: string[] }).sentenceSaid);
  await awaitTurn(page, "lineup", 0);
  await expect(page.getByTestId("speaker")).toBeHidden();
  const words = (await lineup.getAttribute("data-sentence"))!.split(" ");
  // A wrong card first: it slides back and nothing is said.
  await page.getByTestId("cards").locator(`.word-card[data-word="${words[1]}"]`).click();
  await awaitTurn(page, "lineup", 0);
  await page.getByTestId("picture").click({ force: true });
  for (let s = 0; s < words.length - 1; s++) {
    await page.getByTestId("cards").locator(`.word-card[data-word="${words[s]}"]:not(.gone)`).first().click();
    await expect(page.locator(`.vocab-slot[data-slot="${s}"]`)).toHaveClass(/filled/);
  }
  expect(await said()).toEqual([]);
  await page.getByTestId("cards").locator(`.word-card[data-word="${words.at(-1)}"]:not(.gone)`).first().click();
  await expect.poll(said, { timeout: 15_000 }).toHaveLength(1);
});

test("every empty blank is the same size, whatever word goes there; it fits its card once filled", async ({ page }) => {
  await openGame(page, "lineup", "5", { sentenceUnlockPath: true });
  await awaitTurn(page, "lineup", 0);
  const words = (await page.getByTestId("lineup").getAttribute("data-sentence"))!.split(" ");
  expect(new Set(words.map((w) => w.length)).size).toBeGreaterThan(1); // one-kana particles and longer words
  const widths = async () => Promise.all((await page.locator(".vocab-slot:not(.filled)").all()).map(async (s) => Math.round((await s.boundingBox())!.width)));
  const empty = await widths();
  expect(new Set(empty).size).toBe(1);
  await page.getByTestId("cards").locator(`.word-card[data-word="${words[0]}"]`).click();
  const slot0 = page.locator('.vocab-slot[data-slot="0"]');
  await expect(slot0).toHaveClass(/filled/);
  const card = (await slot0.locator(".word-card").boundingBox())!;
  const filled = (await slot0.boundingBox())!;
  expect(Math.abs(filled.width - card.width)).toBeLessThan(2);

  // Find & Fill's gap: one width for every sentence, however long the answer.
  await openGame(page, "fill", "1");
  const gaps = new Map<string, number>();
  for (let i = 0; i < 8 && gaps.size < 2; i++) {
    await awaitTurn(page, "fill", i);
    const answer = (await page.getByTestId("fill").getAttribute("data-answer"))!;
    gaps.set(answer, Math.round((await page.getByTestId("gap").boundingBox())!.width));
    await page.getByTestId("choices").locator(`.word-card[data-word="${answer}"]`).click();
    await expect(page.locator(".slot.filled")).toHaveCount(i + 1, { timeout: 20_000 });
  }
  expect(gaps.size).toBe(2); // two different answers came up
  expect(new Set(gaps.values()).size).toBe(1);
});

/** The vertical middle of every item in a sentence row, in order. */
const lineYs = (page: Page, row: string, item: string) =>
  page.getByTestId(row).locator(item).evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2)));

test("a blank waits on the line its word will have: filling one never moves a word to another line", async ({ page }) => {
  // Stage 7's sentences are seven cards; they wrap on a phone and a tablet.
  await openGame(page, "lineup", "7", { sentenceUnlockPath: true });
  const lineup = page.getByTestId("lineup");
  for (let i = 0; i < 2; i++) {
    await awaitTurn(page, "lineup", i);
    const words = (await lineup.getAttribute("data-sentence"))!.split(" ");
    // Seven cards: two lines on a tablet, up to four on a phone.
    const lines = await page.getByTestId("slots").locator(".sentence-line").count();
    expect(lines).toBeLessThanOrEqual(page.viewportSize()!.width > 560 ? 2 : 4);
    if (page.viewportSize()!.width <= 560) expect(lines).toBeGreaterThan(1); // so the test sees a wrap
    const before = await lineYs(page, "slots", ".vocab-slot");
    for (let s = 0; s < words.length; s++) {
      await page.getByTestId("cards").locator(`.word-card[data-word="${words[s]}"]:not(.gone)`).first().click();
      await expect(page.locator(`.vocab-slot[data-slot="${s}"]`)).toHaveClass(/filled/);
      await page.waitForTimeout(350); // the card's flight in
      const now = await lineYs(page, "slots", ".vocab-slot");
      for (let k = 0; k < now.length; k++) expect(Math.abs(now[k] - before[k]), `${words.join(" ")}: slot ${k} after ${s}`).toBeLessThanOrEqual(2);
    }
    await expect(page.locator(".slot.filled")).toHaveCount(i + 1, { timeout: 20_000 });
  }

  await openGame(page, "fill", "7");
  for (let i = 0; i < 3; i++) {
    await awaitTurn(page, "fill", i);
    const before = await lineYs(page, "sentence", ":scope > * > *");
    const answer = (await page.getByTestId("fill").getAttribute("data-answer"))!;
    await page.getByTestId("choices").locator(`.word-card[data-word="${answer}"]`).click();
    await expect(page.getByTestId("gap")).toHaveClass(/filled/);
    await page.waitForTimeout(350);
    const now = await lineYs(page, "sentence", ":scope > * > *");
    for (let k = 0; k < now.length; k++) expect(Math.abs(now[k] - before[k]), `fill ${i}: card ${k}`).toBeLessThanOrEqual(2);
    await expect(page.locator(".slot.filled")).toHaveCount(i + 1, { timeout: 20_000 });
  }
});
