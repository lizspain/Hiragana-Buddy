// The draft sentence list for the sentence games (docs/SENTENCE-GAMES.md).
// Find & Fill never gaps a noun (Liz, Dec 5): the missing word is a verb,
// adjective, adverb or particle, what grades 2–3 need most.
// Run: node scripts/sentences-src.mjs → data/sentences.json and
// reference/sentences-review.csv. Draft by Claude, Dec 5 2026 (harder stages 3–8 Dec 6): every sentence
// waits for a teacher's or native speaker's check (review: true).
import { writeFileSync } from "node:fs";

// [cards (spaces), gap index, choices (answer first), picture, English, kind,
//  other right orders (Line Up takes any of them; "|" between orders)]
// Stages 1–2 stay short (3 and 4 cards); from stage 3 each adds a piece of
// Japanese sentence structure (Liz, Dec 6: "too simple; get increasingly
// complex past the first two sets"), up to 7 cards.
const S = {
  1: [
    ["ねこ が います", 2, "います あります です", "neko.webp", "There is a cat.", "verb"],
    ["いぬ が います", 2, "います あります です", "inu.webp", "There is a dog.", "verb"],
    ["とり が います", 2, "います あります です", "tori.webp", "There is a bird.", "verb"],
    ["うさぎ が います", 2, "います あります です", "usagi.webp", "There is a rabbit.", "verb"],
    ["さかな が います", 2, "います あります です", "sakana.webp", "There is a fish.", "verb"],
    ["りんご が あります", 2, "あります います です", "ringo.webp", "There is an apple.", "verb"],
    ["かさ が あります", 2, "あります います です", "kasa.webp", "There is an umbrella.", "verb"],
    ["はこ が あります", 2, "あります います です", "hako.webp", "There is a box.", "verb"],
  ],
  2: [
    ["ぞう は おおきい です", 2, "おおきい ちいさい かるい", "zou.webp", "The elephant is big.", "adjective"],
    ["とり は ちいさい です", 2, "ちいさい おおきい おもい", "tori.webp", "The bird is small.", "adjective"],
    ["くま は おおきい です", 2, "おおきい ちいさい かるい", "kuma.webp", "The bear is big.", "adjective"],
    ["りんご は あかい です", 2, "あかい あおい くろい", "ringo.webp", "The apple is red.", "adjective"],
    ["うみ は あおい です", 2, "あおい あかい くろい", "umi.webp", "The sea is blue.", "adjective"],
    ["いちご は あかい です", 2, "あかい あおい くろい", "ichigo.webp", "The strawberry is red.", "adjective"],
    ["かめ は おそい です", 2, "おそい はやい あかい", "kame.webp", "The turtle is slow.", "adjective"],
    ["あかちゃん は ちいさい です", 2, "ちいさい おおきい ながい", "akachan.webp", "The baby is small.", "adjective"],
  ],
  3: [
    ["ねこ は さかな を たべます", 4, "たべます のみます うたいます", "neko.webp", "The cat eats fish.", "verb"],
    ["うさぎ は にんじん を たべます", 3, "を に で", "usagi.webp", "The rabbit eats carrots.", "particle"],
    ["さる は もも を たべます", 4, "たべます のみます なげます", "saru.webp", "The monkey eats a peach.", "verb"],
    ["いぬ は みず を のみます", 3, "を に で", "inu.webp", "The dog drinks water.", "particle"],
    ["おかあさん は うた を うたいます", 4, "うたいます たべます のみます", "okaasan.webp", "Mum sings a song.", "verb"],
    ["わたし は ほん を よみます", 3, "を に で", "", "I read a book.", "particle"],
    ["せんせい は え を かきます", 4, "かきます よみます のみます", "", "The teacher draws a picture.", "verb"],
    ["くま は さかな を たべます", 3, "を に で", "kuma.webp", "The bear eats fish.", "particle"],
  ],
  4: [
    ["きのう は りんご を たべました", 4, "たべました たべます たべません", "ringo.webp", "Yesterday (I) ate an apple.", "verb"],
    ["わたし は きのう こうえん に いきました", 5, "いきました いきます いきません", "", "I went to the park yesterday.", "verb", "きのう わたし は こうえん に いきました"],
    ["あした は おべんとう を たべます", 4, "たべます たべました たべませんでした", "obentou.webp", "Tomorrow (I) will eat a box lunch.", "verb"],
    ["けさ は あさごはん を たべました", 4, "たべました たべます たべません", "", "This morning (I) ate breakfast.", "verb"],
    ["あした は こま を まわします", 4, "まわします まわしました まわしませんでした", "koma.webp", "Tomorrow (I) will spin a top.", "verb"],
    ["わたし は まいにち がっこう に いきます", 4, "に を で", "", "I go to school every day.", "particle", "まいにち わたし は がっこう に いきます"],
    ["あした は たこ を あげます", 4, "あげます あげました あげませんでした", "tako-kite.webp", "Tomorrow (I) will fly a kite.", "verb"],
    ["きのう は あめ が ふりました", 4, "ふりました ふります ふりません", "ame.webp", "Yesterday it rained.", "verb"],
  ],
  5: [
    ["あかい りんご が あります", 0, "あかい あおい くろい", "ringo.webp", "There is a red apple.", "adjective"],
    ["おおきい ぞう が います", 0, "おおきい ちいさい かるい", "zou.webp", "There is a big elephant.", "adjective"],
    ["うみ に ちいさい たこ が います", 1, "に を で", "tako-octopus.webp", "There is a small octopus in the sea.", "particle", "ちいさい たこ が うみ に います"],
    ["き に ちいさい とり が います", 2, "ちいさい おおきい ながい", "tori.webp", "There is a small bird in the tree.", "adjective", "ちいさい とり が き に います"],
    ["はこ に まるい たま が あります", 1, "に を で", "tama.webp", "There is a round ball in the box.", "particle", "まるい たま が はこ に あります"],
    ["しろい うさぎ が います", 0, "しろい くろい あかい", "usagi.webp", "There is a white rabbit.", "adjective"],
    ["そら に まるい つき が あります", 4, "が を で", "tsuki.webp", "There is a round moon in the sky.", "particle", "まるい つき が そら に あります"],
    ["あまい いちご が たくさん あります", 3, "たくさん とても ゆっくり", "ichigo.webp", "There are lots of sweet strawberries.", "adverb"],
  ],
  6: [
    ["さかな は うみ で およぎます", 3, "で が の", "sakana.webp", "Fish swim in the sea.", "particle"],
    ["いぬ と こうえん で あそびます", 1, "と を に", "inu.webp", "(I) play in the park with the dog.", "particle", "こうえん で いぬ と あそびます"],
    ["おかあさん と うた を うたいます", 1, "と を に", "okaasan.webp", "(I) sing a song with Mum.", "particle", "うた を おかあさん と うたいます"],
    ["としょかん で ほん を よみます", 1, "で を へ", "", "(I) read books at the library.", "particle", "ほん を としょかん で よみます"],
    ["でんしゃ で えき に いきます", 1, "で を へ", "", "(I) go to the station by train.", "particle", "えき に でんしゃ で いきます"],
    ["ともだち と がっこう へ いきます", 3, "へ を で", "", "(I) go to school with a friend.", "particle", "がっこう へ ともだち と いきます"],
    ["うさぎ は はやく はしります", 2, "はやく とても おおきい", "usagi.webp", "The rabbit runs fast.", "adverb"],
    ["かめ は ゆっくり あるきます", 2, "ゆっくり とても ちいさい", "kame.webp", "The turtle walks slowly.", "adverb"],
  ],
  7: [
    ["き の うえ に とり が います", 1, "の を が", "tori.webp", "There is a bird up in the tree.", "particle", "とり が き の うえ に います"],
    ["はこ の なか に ねこ が います", 3, "に を で", "neko.webp", "There is a cat in the box.", "particle", "ねこ が はこ の なか に います"],
    ["き の した に いぬ が います", 6, "います あります です", "inu.webp", "There is a dog under the tree.", "verb", "いぬ が き の した に います"],
    ["はこ の なか に たま が あります", 6, "あります います です", "hako.webp", "There is a ball in the box.", "verb", "たま が はこ の なか に あります"],
    ["うみ の なか に たこ が います", 1, "の を が", "tako-octopus.webp", "There is an octopus in the sea.", "particle", "たこ が うみ の なか に います"],
    ["き の まえ に うま が います", 5, "が を で", "uma.webp", "There is a horse in front of the tree.", "particle", "うま が き の まえ に います"],
    ["つくえ の うえ に りんご が あります", 3, "に を で", "ringo.webp", "There is an apple on the desk.", "particle", "りんご が つくえ の うえ に あります"],
    ["き の うしろ に きつね が います", 6, "います あります です", "kitsune.webp", "There is a fox behind the tree.", "verb", "きつね が き の うしろ に います"],
  ],
  8: [
    ["あめ が ふります から かさ を もちます", 3, "から まで を", "kasa.webp", "It's raining, so (I) take an umbrella.", "particle"],
    ["おなか が すきました から おべんとう を たべます", 6, "たべます のみます うたいます", "obentou.webp", "(I'm) hungry, so (I) eat my box lunch.", "verb"],
    ["あさごはん を たべて がっこう に いきます", 2, "たべて たべます たべません", "", "(I) eat breakfast and then go to school.", "verb"],
    ["かめ は あまり はしりません", 3, "はしりません はしります はしりました", "kame.webp", "The turtle doesn't run much.", "verb"],
    ["さかな は ぜんぜん あるきません", 3, "あるきません あるきます あるきました", "sakana.webp", "Fish never walk.", "verb"],
    ["ねこ は あまり みず を のみません", 2, "あまり とても おおきい", "neko.webp", "Cats don't drink much water.", "adverb"],
    ["ぞう は はな が ながい です", 3, "が を で", "zou.webp", "The elephant's trunk is long.", "particle"],
    ["て を あらって ごはん を たべます", 2, "あらって あらいます あらいません", "", "(I) wash (my) hands and then eat.", "verb"],
  ],
};
const STAGE_NOTE = {
  1: "N が います / あります (3 cards): います for living things, あります for things",
  2: "N は Adj です (4 cards): describing",
  3: "N は N を V ます (5 cards): who does what",
  4: "When (4–6 cards): きのう / けさ → ました, あした / まいにち → ます; going に a place",
  5: "Adj N (4–6 cards): a describing word goes before its noun; place に",
  6: "Where で, with whom と, by what で, to where へ, how (はやく, ゆっくり) (4–5 cards); Line Up takes either order",
  7: "N の うえ / した / なか / まえ / うしろ に (7 cards): where things are; Line Up takes either order",
  8: "Two parts: から (so), the て form (and then); あまり / ぜんぜん + a negative verb; N は N が Adj (4–7 cards)",
};

const sentences = [];
for (const [stage, rows] of Object.entries(S))
  rows.forEach(([text, gap, choices, picture, en, gapKind, others], i) =>
    sentences.push({
      id: `s${stage}-${String(i + 1).padStart(2, "0")}`,
      stage,
      cards: text.split(" "),
      ...(others ? { orders: others.split("|").map((o) => o.trim().split(" ")) } : {}),
      gap,
      gapKind,
      choices: choices.split(" "),
      ...(picture ? { picture } : {}),
      en,
      review: true,
    }),
  );
writeFileSync(
  new URL("../data/sentences.json", import.meta.url),
  JSON.stringify(
    {
      meta: {
        source: "Draft by Claude (Dec 2026) for docs/SENTENCE-GAMES.md, from words Look & Write has pictures for and the grammar core of ja-common-words.json. review: true until a teacher or native speaker checks it. Built by scripts/sentences-src.mjs.",
        stages: STAGE_NOTE,
        fields: "orders: other word orders Line Up takes as right (same cards); cards: the sentence's words in order (one card each, particles their own card); gap: the card Find & Fill leaves out (never a noun: gapKind is verb, adjective, adverb or particle); choices: the cards offered there, the answer first; picture: a Look & Write picture (public/vocab/), or none (grades 2–3 read the sentence).",
      },
      sentences,
    },
    null,
    1,
  ) + "\n",
);
const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
const csv = ["id,stage,sentence,missing word,kind,choices,Line Up also takes,picture,English,ok? (y/n),notes"];
for (const s of sentences)
  csv.push([s.id, s.stage, s.cards.join(" ") + "。", s.cards[s.gap], s.gapKind, s.choices.join(" / "), (s.orders ?? []).map((o) => o.join(" ") + "。").join(" / "), s.picture ?? "", s.en, "", ""].map(q).join(","));
writeFileSync(new URL("../reference/sentences-review.csv", import.meta.url), "﻿" + csv.join("\r\n") + "\r\n");
console.log(sentences.length, "sentences");
