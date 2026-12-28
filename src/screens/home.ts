import type { Nav, Screen } from "../app";
import { setSoundEnabled, thunk, unlockAudio } from "../ui/audio";
import { h, holdButton, html, ICON, kanaSvg, mascot, modal, quiet } from "../ui/dom";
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
    getSettings().sound ? null : soundOnButton(),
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
 * Sound off is saved on the device, and the switch for it sits on the writing
 * screen where a stray tap reaches it, so a muted app looked the same as a
 * broken one from here. While sound is off, a crossed-out speaker pill sits
 * under the title (the header has no room for a second round button on a
 * phone); one tap turns sound back on, with the "tok" that says so, and the
 * pill goes away along with the badge on Listen & Match.
 */
function soundOnButton(): HTMLButtonElement {
  const btn = h(
    "button",
    {
      class: "pill-btn soft sound-off-pill",
      "data-testid": "sound-on",
      onclick: () => {
        setSoundEnabled(true);
        void saveSettings({ sound: true });
        unlockAudio();
        thunk();
        btn.closest(".home")?.querySelector(".muted-badge")?.remove();
        btn.remove();
      },
    },
    h("span", { html: ICON.soundOff }),
    "Sound is off. Tap to turn it on",
  );
  return quiet(btn);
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
