// Look & Write: the stage path (docs/VOCAB-SPELLING-DESIGN.md "Getting in",
// "Unlocking", "Expansion stages", "Golden stones"). 1A → 1B → 2A → 2B, each
// stone showing its first word's picture and the best stars earned. 1A is open
// from the start; a stage opens when the one before has a best of 2 stars, or
// when a grown-up unlocks the whole path. Colours, Shapes, Animals and Numbers
// follow 2B as four more stones along the path; they open together when 2B
// reaches 2 stars. Independent of Listen & Match.
//
// Each stage has a golden stone at its right, out once the stage has 3 stars:
// the same words spelled from memory (no spoken prompt). 3 stars on a golden
// stone win it a wreath of leaves. The stones, mascot and arrival animations
// are the shared stone path.

import "../vocab/vocab.css";
import type { Nav, Screen } from "../app";
import { getSettings, vocabBestStars } from "../store";
import { h } from "../ui/dom";
import { GOLD_OPENS_AT, WREATH_STARS } from "../vocab/config";
import { goldId, opensAfter, stageById, stageFace, VOCAB_STAGES } from "../vocab/stages";
import { stonePath, type PathArrival } from "./stone-path";
import { pictureUrl } from "./vocab";

const stageName = (id: string) => (stageById(id)?.kind === "class" ? `stage ${id}` : `${id} stage`);

export function vocabPathScreen(nav: Nav, arrival?: PathArrival): Screen {
  return stonePath(
    {
      ids: VOCAB_STAGES.map((s) => s.id),
      face: (id) => h("img", { class: "stone-picture", src: pictureUrl(stageFace(stageById(id)!)), alt: "", draggable: "false" }),
      best: vocabBestStars,
      unlockAll: getSettings().vocabUnlockPath,
      opensAfter: (id) => opensAfter(VOCAB_STAGES, id),
      play: (id) => nav.vocab(id),
      name: stageName,
      gold: { id: goldId, opensAt: GOLD_OPENS_AT, wreathAt: WREATH_STARS, name: (id) => `golden ${stageName(id)}` },
      testId: "vocab-path",
      home: () => nav.home(),
    },
    arrival,
  );
}
