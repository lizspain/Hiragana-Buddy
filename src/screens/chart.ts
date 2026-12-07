import type { Nav, Screen } from "../app";
import { charts, katakanaCharts } from "../data";
import type { Script } from "../engine/kana";
import { sayKana, unlockAudio } from "../ui/audio";
import { h, ICON, iconButton, kanaSvg, stars } from "../ui/dom";
import { bestStars, findItem, getSettings, saveSettings } from "../store";
import { pageBurst } from "../ui/burst";

type Page = "basic" | "voiced" | "small";
const PAGE_ICON: Record<Script, Record<Page, string>> = {
  hiragana: { basic: "あ", voiced: "が", small: "ゃ" },
  katakana: { basic: "ア", voiced: "ガ", small: "ャ" },
};
const CHARTS = { hiragana: charts, katakana: katakanaCharts };

/** The script the chart last showed, so it opens where the child left it. */
let lastScript: Script = "hiragana";

/**
 * ひらがな / カタカナ, for the grown-up: two chips, the current one lit. Shown
 * only when the Katakana setting is on. Returns null when it's off.
 */
export function scriptSwitch(current: Script, onPick: (s: Script) => void): HTMLElement | null {
  if (!getSettings().katakana) return null;
  const el = h("div", { class: "script-switch", role: "tablist", "data-testid": "script-switch" });
  const chips = (["hiragana", "katakana"] as Script[]).map((s) =>
    h(
      "button",
      {
        class: "chip",
        role: "tab",
        lang: "ja",
        "data-script": s,
        onclick: () => {
          set(s);
          onPick(s);
        },
      },
      s === "hiragana" ? "ひらがな" : "カタカナ",
    ),
  );
  const set = (s: Script) => markScript(el, s);
  el.append(...chips);
  set(current);
  // Katakana has just opened itself: its chip glows, with a burst of stars, until it's tapped.
  if (getSettings().katakanaNew) {
    const kata = chips[1];
    kata.classList.add("new");
    kata.dataset.testid = "katakana-new";
    requestAnimationFrame(() => {
      if (kata.isConnected && !matchMedia("(prefers-reduced-motion: reduce)").matches) pageBurst(kata, 1100);
    });
    kata.addEventListener("click", () => {
      kata.classList.remove("new");
      void saveSettings({ katakanaNew: false });
    }, { once: true });
  }
  return el;
}

/** Light the chip for this script on a switch made by `scriptSwitch` (null: no switch, nothing to do). */
export function markScript(el: HTMLElement | null, s: Script): void {
  el?.querySelectorAll<HTMLElement>(".chip").forEach((c) => {
    const on = c.dataset.script === s;
    c.classList.toggle("on", on);
    c.setAttribute("aria-selected", String(on));
  });
}

/** The tappable kana chart, used for single-letter practice and the tile editor. */
export function kanaChart(
  onPick: (k: string) => void,
  opts: { withLongMark?: boolean; start?: Page; showStars?: boolean; script?: Script } = {},
): HTMLElement {
  let page: Page = opts.start ?? "basic";
  let script: Script = getSettings().katakana ? (opts.script ?? lastScript) : "hiragana";
  const grid = h("div", { class: "chart-grid" });
  const tabs = h("div", { class: "chart-tabs", role: "tablist" });

  // Tabs are built once; switching only moves the "on" class, so the colour can fade across.
  tabs.append(
    ...(Object.keys(PAGE_ICON.hiragana) as Page[]).map((p) =>
      h(
        "button",
        {
          class: "chart-tab",
          role: "tab",
          "aria-label": p,
          "data-page": p,
          onclick: () => {
            page = p;
            render();
          },
        },
        kanaSvg(PAGE_ICON[script][p]),
      ),
    ),
  );
  const switcher = scriptSwitch(script, (s) => {
    script = lastScript = s;
    tabs.querySelectorAll<HTMLElement>(".chart-tab").forEach((t) => t.replaceChildren(kanaSvg(PAGE_ICON[s][t.dataset.page as Page])));
    render();
  });

  function render() {
    tabs.querySelectorAll<HTMLElement>(".chart-tab").forEach((t) => {
      const on = t.dataset.page === page;
      t.classList.toggle("on", on);
      t.setAttribute("aria-selected", String(on));
    });
    const rows = CHARTS[script][page].map((r) => [...r]);
    if (page === "small" && opts.withLongMark !== false) rows.push(["ー", null, null, null, null]);
    grid.replaceChildren(
      ...rows.flat().map((k) => {
        // One kana: a letter practised before wears its best stars.
        const item = k && opts.showStars ? findItem("kana", [k]) : undefined;
        const done = item && bestStars(item) > 0 ? item : undefined; // only earned stars show
        return k
          ? h(
              "button",
              {
                class: done ? "chart-cell done" : "chart-cell",
                "data-quiet": "", // it says its kana
                "aria-label": k,
                "data-kana": k,
                onclick: () => {
                  unlockAudio();
                  sayKana(k);
                  onPick(k);
                },
              },
              kanaSvg(k),
              done ? stars(bestStars(done), "stars tiny") : null,
            )
          : h("span", { class: "chart-cell empty" });
      }),
    );
  }
  render();
  return h("div", { class: "chart" }, switcher, tabs, grid);
}

export function chartScreen(nav: Nav): Screen {
  let picked = false;
  const el = h(
    "div",
    { class: "screen chart-screen" },
    h("header", { class: "topbar" }, iconButton(ICON.home, "Home", () => nav.home(), "home")),
    kanaChart(
      (k) => {
        if (picked) return;
        picked = true;
        // Let the sound play a beat before the writing screen starts talking.
        setTimeout(() => nav.write({ kind: "kana", kana: [k], input: k, mode: "chart" }), 450);
      },
      { withLongMark: false, showStars: true },
    ),
  );
  return { el };
}
