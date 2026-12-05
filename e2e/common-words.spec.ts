// The checked words of the 1,000 common Japanese words, in Write a word.

import { expect, setSettings, test } from "./fixtures";

const word = (page: import("@playwright/test").Page) =>
  page.getByTestId("tiles").locator(".tile:not(.add)").evaluateAll((ts) => ts.map((t) => (t as HTMLElement).dataset.kana).join(""));

test("an English word from the common list gives its Japanese word, one spelling, no choice", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("go-word").click();
  const input = page.getByTestId("word-input");
  await input.fill("fast");
  await expect.poll(() => word(page)).toBe("はやい");
  await expect(page.locator(".choices .chip")).toHaveCount(0);
  await expect(page.getByTestId("hint")).toHaveText("");
  // The hand-made dictionary still comes first: dog offers どっぐ and いぬ.
  await input.fill("dog");
  await expect.poll(() => word(page)).toBe("どっぐ");
  await expect(page.locator(".choices .chip")).toHaveCount(2);
  await page.screenshot({ path: `test-results/common-words-${test.info().project.name}.png` });
  await input.fill("fast");
  await page.getByTestId("start").click();
  await expect(page.getByTestId("stage")).toHaveAttribute("data-kana", "は");
});

test("katakana on: a loanword from the common list starts in katakana", async ({ page }) => {
  await page.goto("/");
  await setSettings(page, { katakana: true });
  await page.getByTestId("go-word").click();
  await page.getByTestId("word-input").fill("television");
  await expect.poll(() => word(page)).toBe("テレビ");
});

test("the About screen credits the word list", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Settings/ }).focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("Enter"); // the hold gate's keyboard route
  await expect(page.getByTestId("word-list-credit")).toContainText("JMdict");
  await expect(page.getByTestId("word-list-credit")).toContainText("CC BY-SA 4.0");
});
