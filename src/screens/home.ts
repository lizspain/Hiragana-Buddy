import type { Nav, Screen } from "../app";
import { setSoundEnabled, unlockAudio } from "../ui/audio";
import { h, holdButton, html, ICON, kanaSvg, mascot, modal } from "../ui/dom";
import { getSettings, saveSettings } from "../store";
import { VOCAB_ICON, VOCAB_NAME } from "../vocab/config";
import { SENTENCE_GAMES, type SentenceGameKind } from "../sentence/sentences";

export function homeScreen(nav: Nav): Screen {
  const el = h(
    "div",
    { class: "screen home" },
    h(
      "header",
      { class: "home-head" },
      h(
        "div",
        { class: "brand-lockup" },
        mascot("mascot"),
        h(
          "div",
          { class: "title" },
          h("h1", null, h("span", null, "Hiragana"), " ", h("span", null, "Buddy")),
          h("p", { class: "subtitle", lang: "ja" }, "ひらがな の ともだち"),
        ),
      ),
      holdButton(ICON.gear, "Settings", 1500, () => nav.parent()),
    ),
    h(
      "nav",
      { class: "big-choices" },
      h(
        "button",
        {
          class: "big-btn word",
          "data-testid": "go-word",
          onclick: () => {
            unlockAudio();
            nav.entry();
          },
        },
        html(`<span class="big-icon">${ICON.wordBubble}</span>`),
        h("span", { class: "big-label" }, "Write a word"),
      ),
      h(
        "button",
        {
          class: "big-btn letter",
          "data-testid": "go-letter",
          onclick: () => {
            unlockAudio();
            nav.chart();
          },
        },
        h("span", { class: "big-icon tile" }, kanaSvg("あ")),
        h("span", { class: "big-label" }, "One kana"),
      ),
      listenButton(nav),
      vocabButton(nav),
      // Grades 2–3, behind their own grown-ups' switch (Liz, Dec 5).
      ...(getSettings().sentenceGames ? [sentenceButton(nav, "fill"), sentenceButton(nav, "lineup")] : []),
    ),
  );

  return {
    el,
    mounted() {
      maybeShowInstallTip();
    },
  };
}

/**
 * Listen & Match can't be played silent: with sound off the button wears a
 * crossed-out speaker, and tapping it turns sound back on before the game opens.
 */
function listenButton(nav: Nav): HTMLButtonElement {
  const muted = !getSettings().sound;
  return h(
    "button",
    {
      class: "big-btn listen",
      "data-testid": "go-listen",
      onclick: () => {
        if (!getSettings().sound) {
          setSoundEnabled(true);
          void saveSettings({ sound: true });
        }
        unlockAudio();
        nav.path();
      },
    },
    html(`<span class="big-icon">${ICON.ear}</span>`),
    h("span", { class: "big-label" }, "Listen & Match"),
    muted ? html(`<span class="muted-badge" aria-label="Sound is off">${ICON.soundOff}</span>`) : null,
  );
}

/** Look & Write: opens its stage path. */
function vocabButton(nav: Nav): HTMLButtonElement {
  return h(
    "button",
    {
      class: "big-btn vocab",
      "data-testid": "go-vocab",
      onclick: () => {
        unlockAudio();
        nav.vocabPath();
      },
    },
    h("span", { class: "big-icon picture" }, h("img", { src: VOCAB_ICON, alt: "", draggable: "false" })),
    h("span", { class: "big-label" }, VOCAB_NAME.en),
  );
}

/** A sentence game: opens its stage path. */
function sentenceButton(nav: Nav, game: SentenceGameKind): HTMLButtonElement {
  return h(
    "button",
    {
      class: `big-btn sentence ${game}`,
      "data-testid": `go-${game}`,
      onclick: () => {
        unlockAudio();
        nav.sentencePath(game);
      },
    },
    html(`<span class="big-icon">${game === "fill" ? ICON.fillCards : ICON.lineCards}</span>`),
    h("span", { class: "big-label" }, SENTENCE_GAMES[game].name),
  );
}

/** One-time "Add to Home Screen" tip for iPhone/iPad Safari (keeps history safe). */
function maybeShowInstallTip() {
  const s = getSettings();
  const ua = navigator.userAgent;
  const iOS = /iPad|iPhone|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone;
  if (!iOS || standalone || s.iosTipShown) return;
  void saveSettings({ iosTipShown: true });
  const m = modal(
    h(
      "div",
      { class: "tip" },
      h("p", { class: "tip-title" }, "For grown-ups: keep your stars safe"),
      h(
        "div",
        { class: "tip-steps" },
        h("div", { class: "tip-step" }, html(`<span class="tip-icon">${ICON.share}</span>`), h("span", null, "Tap Share")),
        h("div", { class: "tip-arrow", html: ICON.back }),
        h("div", { class: "tip-step" }, html(`<span class="tip-icon">${ICON.addSquare}</span>`), h("span", null, "Add to Home Screen")),
      ),
      h("p", { class: "tip-small" }, "Safari can clear saved progress after a week away. The Home Screen app keeps it."),
      h("button", { class: "pill-btn", onclick: () => m.close() }, "OK"),
    ),
  );
}
