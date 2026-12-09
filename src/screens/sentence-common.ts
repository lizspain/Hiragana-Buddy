// Pieces both sentence games share (docs/SENTENCE-GAMES.md): word cards drawn
// from the stroke data, the picture with its say-it-again button, the pebble
// tray, and saying a card the way it sounds in a sentence.

import { sayCard } from "../ui/audio";
import { h, ICON, wordSvg } from "../ui/dom";
import { PARTICLE_SOUND, type Sentence } from "../sentence/sentences";

export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const UNDER_TEST = typeof navigator !== "undefined" && navigator.webdriver;

/** The sentence's picture, if it has one. */
export const sentencePicture = (s: Sentence): string | null => (s.picture ? `vocab/${s.picture}` : null);

/** A pebble: the sentence's picture on it, or a plain stone. */
const pebbleFace = (s: Sentence) => {
  const src = sentencePicture(s);
  return src ? [h("img", { src, alt: "" })] : [];
};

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

/** The widest row (kana, blanks counted at BLANK_KANA) a tablet shows on one line. */
const ONE_LINE_KANA = 16;

/** An empty blank, the same for every word. */
export const blankSlot = (attrs: Record<string, string>) => h("span", { class: "vocab-slot word-gap", ...attrs });

/**
 * The widest row a stage shows, for sizing: kana in all (an empty blank
 * counts as BLANK_KANA, so a row fits both before and after it fills), and cards.
 */
export function sizeVars(sentences: readonly Sentence[]): string {
  const glyphs = Math.max(...sentences.map((s) => s.cards.reduce((n, w) => n + Math.max([...w].length, BLANK_KANA), 0)));
  const cards = Math.max(...sentences.map((s) => s.cards.length));
  // Past ONE_LINE_KANA, one line would shrink the kana below a child's size on
  // a tablet: size for two lines instead (a little under twice the room, as
  // breaks never fall exactly at the edge).
  const fill = glyphs > ONE_LINE_KANA ? 1.7 : 1;
  return `--glyphs:${glyphs};--cards:${cards};--blank:${BLANK_KANA};--fill:${fill}`;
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
    const src = sentencePicture(s);
    // No picture: the words alone, with the say-it-again button where the picture was.
    look.classList.toggle("no-picture", !src);
    pictures.replaceChildren(...(src ? [h("span", { class: "vocab-picture arrive" }, h("img", { src, alt: "", draggable: "false" }))] : []));
  };
  return { look, speaker, pictures, soundHint, show };
}

/** The pebble tray: one slot per sentence. */
export function pebbleTray(n: number) {
  const slots = Array.from({ length: n }, (_, i) => h("span", { class: "slot", style: `--i:${i}` }));
  const tray = h("div", { class: "match-tray", style: `--count:${n}`, "data-testid": "tray", role: "img", "aria-label": "Pebble tray" }, slots);
  const set = (i: number, s: Sentence, clean: boolean) => {
    slots[i].replaceChildren(h("span", { class: clean ? "pebble gold" : "pebble" }, ...pebbleFace(s)));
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
  const fly = h("span", { class: clean ? "pebble gold flying" : "pebble flying", "aria-hidden": "true" }, ...pebbleFace(s));
  Object.assign(fly.style, { position: "fixed", zIndex: "40", left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px`, padding: `${to.width * 0.14}px` });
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

/**
 * Lay a sentence row out as fixed lines, so nothing jumps when a blank fills.
 * Each item gets the room of the wider of its card and an empty blank, and
 * the row breaks greedily on those widths (as flex-wrap would). A blank then
 * sits on the line its word will have, and neither a short word (a narrower
 * card) nor a long one (a wider card) can pull later words up or push them
 * down. Breaks are worked out again only when the row's width changes.
 *
 * `items` are the row's children in order, with the word each one shows or
 * will show (or every word it might: the widest sets its room). Returns a cleanup.
 */
export function fixLines(row: HTMLElement, items: readonly { el: HTMLElement; word: string | readonly string[] }[]): () => void {
  let lastWidth = -1;
  const lay = () => {
    const width = row.clientWidth;
    if (!width || width === lastWidth) return;
    lastWidth = width;
    // Measure each card and one empty blank, unseen, with the row's own sizes.
    const probe = h("div", { class: "sentence-line sentence-probe", "aria-hidden": "true" });
    const blank = blankSlot({});
    const words = items.map((it) => [...new Set(typeof it.word === "string" ? [it.word] : it.word)]);
    const cards = words.map((ws) => ws.map((w) => h("span", { class: "word-card" }, cardFace(w))));
    probe.append(blank, ...cards.flat());
    row.append(probe);
    const gap = parseFloat(getComputedStyle(probe).columnGap) || 0;
    const blankW = blank.getBoundingClientRect().width;
    const room = cards.map((cs) => Math.max(blankW, ...cs.map((c) => c.getBoundingClientRect().width)));
    probe.remove();

    const lines: HTMLElement[][] = [];
    let used = 0;
    items.forEach((it, i) => {
      const w = room[i];
      if (!lines.length || used + gap + w > width) {
        lines.push([]);
        used = w;
      } else used += gap + w;
      lines.at(-1)!.push(it.el);
    });
    row.replaceChildren(...lines.map((els) => h("div", { class: "sentence-line" }, ...els)));
  };
  lay();
  const ro = new ResizeObserver(lay);
  ro.observe(row);
  return () => ro.disconnect();
}
