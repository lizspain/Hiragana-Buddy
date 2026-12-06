// The sentence games' stone paths (docs/SENTENCE-GAMES.md): one per game, a
// stone per stage, each showing its first sentence's picture and the best
// stars earned. Stage 1 is open from the start; the next opens at 3 stars, or
// when a grown-up unlocks the whole path. The shared stone path draws it.

import "../vocab/vocab.css";
import type { Nav, Screen } from "../app";
import { getSettings, sentenceBestStars } from "../store";
import { h } from "../ui/dom";
import { SENTENCE_GAMES, SENTENCE_STAGES, stoneId, type SentenceGameKind } from "../sentence/sentences";
import { sentencePicture } from "./sentence-common";
import { stonePath, type PathArrival } from "./stone-path";

export function sentencePathScreen(nav: Nav, game: SentenceGameKind, arrival?: PathArrival): Screen {
  const stageOf = (id: string) => SENTENCE_STAGES.find((s) => stoneId(game, s.id) === id)!;
  return stonePath(
    {
      ids: SENTENCE_STAGES.map((s) => stoneId(game, s.id)),
      face: (id) => h("img", { class: "stone-picture", src: sentencePicture(stageOf(id).sentences[0]), alt: "", draggable: "false" }),
      best: sentenceBestStars,
      unlockAll: getSettings().sentenceUnlockPath,
      play: (id) => (game === "fill" ? nav.fill(stageOf(id).id) : nav.lineUp(stageOf(id).id)),
      name: (id) => `${SENTENCE_GAMES[game].name} stage ${stageOf(id).id}`,
      testId: `${game}-path`,
      home: () => nav.home(),
    },
    arrival,
  );
}
