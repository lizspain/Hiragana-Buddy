// Screen router. Screens are plain functions that build a DOM tree and may
// return a cleanup. Back (browser/Android) always returns home.

import type { Stars } from "./engine/matcher";
import type { Item } from "./store";
import { chartScreen } from "./screens/chart";
import { doneScreen } from "./screens/done";
import { entryScreen } from "./screens/entry";
import { homeScreen } from "./screens/home";
import { matchScreen } from "./screens/match";
import { pathScreen, type PathArrival } from "./screens/path";
import { vocabScreen } from "./screens/vocab";
import { vocabPathScreen } from "./screens/vocab-path";
import { parentScreen } from "./screens/parent";
import { fillScreen } from "./screens/fill";
import { lineUpScreen } from "./screens/lineup";
import { sentencePathScreen } from "./screens/sentence-path";
import type { SentenceGameKind } from "./sentence/sentences";
import { writeScreen } from "./screens/write";

export interface Screen {
  el: HTMLElement;
  destroy?: () => void;
  /** Called after the element is in the document. */
  mounted?: () => void;
}

export interface PracticePlan {
  kind: Item["kind"];
  kana: string[];
  input: string;
  mode: Item["mode"];
}

export interface WordResult {
  plan: PracticePlan;
  score: number;
  stars: Stars;
  drawings: [number, number][][][];
}

export interface Nav {
  home(): void;
  chart(): void;
  entry(): void;
  write(plan: PracticePlan): void;
  done(result: WordResult): void;
  parent(): void;
  /** Listen & Match, one game on a set. */
  match(setId?: string): void;
  /** The Listen & Match set path; `arrival` animates a just-finished game's stars onto its stone. */
  path(arrival?: PathArrival): void;
  /** Look & Write, one game on a stage. */
  vocab(stageId?: string): void;
  /** The Look & Write stage path; `arrival` animates a just-finished game's stars onto its stone. */
  vocabPath(arrival?: PathArrival): void;
  /** Find & Fill, one game on a stage. */
  fill(stageId?: string): void;
  /** Line Up, one game on a stage. */
  lineUp(stageId?: string): void;
  /** A sentence game's stage path; `arrival` animates a just-finished game's stars onto its stone. */
  sentencePath(game: SentenceGameKind, arrival?: PathArrival): void;
}

let current: Screen | null = null;
let root: HTMLElement;

export function initRouter(el: HTMLElement): void {
  root = el;
  window.addEventListener("popstate", () => {
    if (location.hash && location.hash !== "#") return;
    void nav.home();
  });
}

function show(screen: Screen, name: string) {
  current?.destroy?.();
  root.replaceChildren(screen.el);
  current = screen;
  document.body.dataset.screen = name;
  screen.mounted?.();
  window.scrollTo(0, 0);
  if (name === "home") {
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  } else if (!location.hash) history.pushState(null, "", "#" + name);
  else history.replaceState(null, "", "#" + name);
}

export const nav: Nav = {
  home: () => show(homeScreen(nav), "home"),
  chart: () => show(chartScreen(nav), "chart"),
  entry: () => show(entryScreen(nav), "entry"),
  write: (plan) => show(writeScreen(nav, plan), "write"),
  done: (result) => show(doneScreen(nav, result), "done"),
  parent: () => show(parentScreen(nav), "parent"),
  match: (setId) => show(matchScreen(nav, setId), "match"),
  path: (arrival) => show(pathScreen(nav, arrival), "path"),
  vocab: (stageId) => show(vocabScreen(nav, stageId), "vocab"),
  vocabPath: (arrival) => show(vocabPathScreen(nav, arrival), "vocab-path"),
  fill: (stageId) => show(fillScreen(nav, stageId), "fill"),
  lineUp: (stageId) => show(lineUpScreen(nav, stageId), "lineup"),
  sentencePath: (game, arrival) => show(sentencePathScreen(nav, game, arrival), `${game}-path`),
};
