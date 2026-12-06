// Pieces both sentence games share (docs/SENTENCE-GAMES.md): word cards drawn
// from the stroke data, the picture with its say-it-again button, the pebble
// tray, and saying a card the way it sounds in a sentence.

import { sayCard } from "../ui/audio";
import { h, ICON, wordSvg } from "../ui/dom";
import { PARTICLE_SOUND, type Sentence } from "../sentence/sentences";

export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const UNDER_TEST = typeof navigator !== "undefined" && navigator.webdriver;

export const sentencePicture = (s: Sentence) => `vocab/${s.picture}`;

/** A card as it reads: is a one-kana particle card (は) said "wa"? Only when it is one. */
export const sayWordCard = (word: string, interrupt = true) => sayCard(word, PARTICLE_SOUND[word], interrupt);

/** Tests read what was said, in order; a child never sees it. */
export function logSaid(what: string) {
  if (!UNDER_TEST) return;
  const w = window as unknown as { sentenceSaid?: string[] };
  (w.sentenceSaid ??= []).push(what);
}

/** A word card's face (the button or span around it is the caller's). */
export const cardFace = (word: string) => wordSvg(word, "word");

/**
 * Every empty blank, in both games, is this many kana wide, whatever word
 * belongs in it: a blank sized for its word gives the answer away. It grows
 * or shrinks to the card once one lands.
 */
export const BLANK_KANA = 2;

/** An empty blank, the same for every word. */
export const blankSlot = (attrs: Record<string, string>) => h("span", { class: "vocab-slot word-gap", ...attrs });

/**
 * The widest row a stage shows, for sizing: kana in all (an empty blank
 * counts as BLANK_KANA, so a row fits both before and after it fills), and cards.
 */
export function sizeVars(sentences: readonly Sentence[]): string {
  const glyphs = Math.max(...sentences.map((s) => s.cards.reduce((n, w) => n + Math.max([...w].length, BLANK_KANA), 0)));
  const cards = Math.max(...sentences.map((s) => s.cards.length));
  return `--glyphs:${glyphs};--cards:${cards};--blank:${BLANK_KANA}`;
}

/** The picture (tap to hear it again) with the speaker badge at its lower right. */
export function lookArea() {
  const soundHint = h("span", { class: "sound-hint", html: ICON.soundOff, "aria-hidden": "true" });
  const speaker = h(
    "button",
    { class: "shelf-play hear-play vocab-say", "data-quiet": "", "data-testid": "speaker", "aria-label": "Hear it again" },
    h("span", { class: "shelf-play-icon", html: ICON.speaker }),
    soundHint,
  );
  const pictures = h("button", { class: "vocab-pictures", "data-quiet": "", "data-testid": "picture", "aria-label": "Hear it again" });
  const look = h("div", { class: "vocab-look" }, pictures, speaker);
  const show = (s: Sentence) => {
    pictures.classList.remove("bounce");
    pictures.replaceChildren(h("span", { class: "vocab-picture arrive" }, h("img", { src: sentencePicture(s), alt: "", draggable: "false" })));
  };
  return { look, speaker, pictures, soundHint, show };
}

/** The pebble tray: one slot per sentence. */
export function pebbleTray(n: number) {
  const slots = Array.from({ length: n }, (_, i) => h("span", { class: "slot", style: `--i:${i}` }));
  const tray = h("div", { class: "match-tray", style: `--count:${n}`, "data-testid": "tray", role: "img", "aria-label": "Pebble tray" }, slots);
  const set = (i: number, s: Sentence, clean: boolean) => {
    slots[i].replaceChildren(h("span", { class: clean ? "pebble gold" : "pebble" }, h("img", { src: sentencePicture(s), alt: "" })));
    slots[i].classList.add("filled");
    slots[i].dataset.clean = String(clean);
  };
  return { tray, slots, set };
}

/** The sentence's pebble flies from the picture into its tray slot. */
export async function flyPebble(from: Element | null, slot: HTMLElement, s: Sentence, clean: boolean, cleanups: (() => void)[], put: () => void) {
  const a = from?.getBoundingClientRect();
  if (reducedMotion() || !a?.width) return put();
  const to = slot.getBoundingClientRect();
  const fly = h("span", { class: clean ? "pebble gold" : "pebble", "aria-hidden": "true" }, h("img", { src: sentencePicture(s), alt: "" }));
  Object.assign(fly.style, { position: "fixed", zIndex: "40", left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px` });
  document.body.appendChild(fly);
  cleanups.push(() => fly.remove());
  const dx = a.left + a.width / 2 - (to.left + to.width / 2);
  const dy = a.top + a.height / 2 - (to.top + to.height / 2);
  await fly
    .animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(2.2)`, opacity: 0.2 },
        { transform: `translate(${dx * 0.4}px, ${dy * 0.5 - 50}px) scale(1.6)`, opacity: 1, offset: 0.5 },
        { transform: "none", opacity: 1 },
      ],
      { duration: 600, easing: "cubic-bezier(.45,0,.3,1)" },
    )
    .finished.catch(() => undefined);
  fly.remove();
  put();
}

/** Restart a one-shot CSS animation class. */
export function restart(el: Element, cls: string) {
  el.classList.remove(cls);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(cls);
}

/** Slide an element from where `from` was to where it is now. */
export function flipFrom(el: HTMLElement, from: DOMRect) {
  if (reducedMotion() || !from.width) return;
  const to = el.getBoundingClientRect();
  el.animate([{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` }, { transform: "none" }], {
    duration: 280,
    easing: "cubic-bezier(.23,1,.32,1)",
  });
}
