// The sentence games' stone paths (docs/SENTENCE-GAMES.md): one per game, a
// stone per stage, each showing a picture of its own (STONE_PICTURES) and the best
// stars earned. Stage 1 is open from the start; the next opens at 2 stars, or
// when a grown-up unlocks the whole path. The shared stone path draws it.

import "../vocab/vocab.css";
import type { Nav, Screen } from "../app";
import { getSettings, sentenceBestStars } from "../store";
import { h, ICON } from "../ui/dom";
import { SENTENCE_GAMES, SENTENCE_STAGES, STONE_PICTURES, stoneId, type SentenceGameKind } from "../sentence/sentences";
import { stonePath, type PathArrival } from "./stone-path";

export function sentencePathScreen(nav: Nav, game: SentenceGameKind, arrival?: PathArrival): Screen {
  const stageOf = (id: string) => SENTENCE_STAGES.find((s) => stoneId(game, s.id) === id)!;
  return stonePath(
    {
      ids: SENTENCE_STAGES.map((s) => stoneId(game, s.id)),
      face: (id) => {
        const pic = STONE_PICTURES.get(stageOf(id).id);
        const src = pic && `vocab/${pic}`;
        return src
          ? h("img", { class: "stone-picture", src, alt: "", draggable: "false" })
          : h("span", { class: "stone-picture", html: game === "fill" ? ICON.fillCards : ICON.lineCards });
      },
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
