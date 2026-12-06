// The draft sentence list for the sentence games (docs/SENTENCE-GAMES.md).
// Run: node scripts/sentences-src.mjs → data/sentences.json and
// reference/sentences-review.csv. Draft by Claude, Dec 5 2026: every sentence
// waits for a teacher's or native speaker's check (review: true).
import { writeFileSync } from "node:fs";

// [cards (spaces), gap index, choices (answer first), picture, English]
const S = {
  1: [
    ["ねこ が います", 0, "ねこ いぬ とり", "neko.webp", "There is a cat."],
    ["いぬ が います", 0, "いぬ さる うま", "inu.webp", "There is a dog."],
    ["とり が います", 0, "とり くま かめ", "tori.webp", "There is a bird."],
    ["うさぎ が います", 0, "うさぎ ぞう しか", "usagi.webp", "There is a rabbit."],
    ["さかな が います", 0, "さかな うし ぶた", "sakana.webp", "There is a fish."],
    ["りんご が あります", 0, "りんご みかん もも", "ringo.webp", "There is an apple."],
    ["かさ が あります", 0, "かさ くつ はさみ", "kasa.webp", "There is an umbrella."],
    ["はこ が あります", 0, "はこ たま こま", "hako.webp", "There is a box."],
  ],
  2: [
    ["ぞう は おおきい です", 2, "おおきい ちいさい かるい", "zou.webp", "The elephant is big."],
    ["とり は ちいさい です", 2, "ちいさい おおきい おもい", "tori.webp", "The bird is small."],
    ["くま は おおきい です", 2, "おおきい ちいさい かるい", "kuma.webp", "The bear is big."],
    ["りんご は あかい です", 2, "あかい あおい くろい", "ringo.webp", "The apple is red."],
    ["うみ は あおい です", 2, "あおい あかい くろい", "umi.webp", "The sea is blue."],
    ["はっぱ は みどり です", 2, "みどり あか しろ", "happa.webp", "The leaf is green."],
    ["かめ は おそい です", 2, "おそい はやい あかい", "kame.webp", "The turtle is slow."],
    ["あかちゃん は ちいさい です", 2, "ちいさい おおきい ながい", "akachan.webp", "The baby is small."],
  ],
  3: [
    ["りんご を たべます", 1, "を が に", "ringo.webp", "(I) eat an apple."],
    ["みず を のみます", 1, "を が に", "mizu.webp", "(I) drink water."],
    ["うた を うたいます", 1, "を が に", "uta.webp", "(I) sing a song."],
    ["ほし を みます", 1, "を が に", "hoshi.webp", "(I) look at the stars."],
    ["かみ を きります", 1, "を が に", "kami.webp", "(I) cut paper."],
    ["おべんとう を たべます", 1, "を が に", "obentou.webp", "(I) eat my box lunch."],
    ["たま を なげます", 1, "を が に", "tama.webp", "(I) throw a ball."],
    ["こま を まわします", 1, "を が に", "koma.webp", "(I) spin a top."],
  ],
  4: [
    ["いぬ が すき です", 1, "が に で", "inu.webp", "(I) like dogs."],
    ["ねこ が すき です", 1, "が に で", "neko.webp", "(I) like cats."],
    ["いちご が すき です", 1, "が に で", "ichigo.webp", "(I) like strawberries."],
    ["もも が すき です", 1, "が に で", "momo.webp", "(I) like peaches."],
    ["だんご が すき です", 1, "が に で", "dango.webp", "(I) like dumplings."],
    ["さる が すき です", 1, "が に で", "saru.webp", "(I) like monkeys."],
    ["にんじん が きらい です", 1, "が に で", "ninjin.webp", "(I) don't like carrots."],
    ["たまねぎ が きらい です", 1, "が に で", "tamanegi.webp", "(I) don't like onions."],
  ],
  5: [
    ["うみ に さかな が います", 1, "に を で", "umi.webp", "There are fish in the sea."],
    ["き に とり が います", 1, "に を で", "ki.webp", "There is a bird in the tree."],
    ["はこ に たま が あります", 1, "に を で", "hako.webp", "There is a ball in the box."],
    ["うみ に たこ が います", 1, "に を で", "tako-octopus.webp", "There is an octopus in the sea."],
    ["き に さる が います", 1, "に を で", "saru.webp", "There is a monkey in the tree."],
    ["えだ に はっぱ が あります", 1, "に を で", "eda.webp", "There are leaves on the branch."],
    ["そら に ほし が あります", 1, "に を で", "hoshi.webp", "There are stars in the sky."],
    ["つき に うさぎ が います", 1, "に を で", "tsuki.webp", "There is a rabbit on the moon (a Japanese folk tale)."],
  ],
  6: [
    ["これ は なん です か", 1, "は を に", "ringo.webp", "What is this?"],
    ["ねこ は どこ です か", 1, "は を に", "neko.webp", "Where is the cat?"],
    ["これ は だれ です か", 1, "は を に", "akachan.webp", "Who is this?"],
    ["いぬ は どこ です か", 1, "は を に", "inu.webp", "Where is the dog?"],
    ["これ は なん です か", 1, "は を に", "hasami.webp", "What is this?"],
    ["これ は だれ です か", 1, "は を に", "okaasan.webp", "Who is this?"],
    ["とり は どこ です か", 1, "は を に", "tori.webp", "Where is the bird?"],
    ["これ は なん です か", 1, "は を に", "donguri.webp", "What is this?"],
  ],
};
const STAGE_NOTE = {
  1: "N が います / あります: the picture word is missing",
  2: "N は Adj です: the describing word is missing",
  3: "N を V ます: the particle を is missing",
  4: "N が すき / きらい です: the particle が is missing",
  5: "Place に N が います / あります: the particle に is missing",
  6: "Questions: the particle は is missing",
};

const sentences = [];
for (const [stage, rows] of Object.entries(S))
  rows.forEach(([text, gap, choices, picture, en], i) =>
    sentences.push({ id: `s${stage}-${String(i + 1).padStart(2, "0")}`, stage, cards: text.split(" "), gap, choices: choices.split(" "), picture, en, review: true }),
  );
writeFileSync(
  new URL("../data/sentences.json", import.meta.url),
  JSON.stringify(
    {
      meta: {
        source: "Draft by Claude (Dec 2026) for docs/SENTENCE-GAMES.md, from words Look & Write has pictures for and the grammar core of ja-common-words.json. review: true until a teacher or native speaker checks it. Built by scripts/sentences-src.mjs.",
        stages: STAGE_NOTE,
        fields: "cards: the sentence's words in order (one card each, particles their own card); gap: the card Find & Fill leaves out; choices: the cards offered there, the answer first; picture: a Look & Write picture (public/vocab/).",
      },
      sentences,
    },
    null,
    1,
  ) + "\n",
);
const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
const csv = ["id,stage,sentence,missing word,choices,picture,English,ok? (y/n),notes"];
for (const s of sentences) csv.push([s.id, s.stage, s.cards.join(" ") + "。", s.cards[s.gap], s.choices.join(" / "), s.picture, s.en, "", ""].map(q).join(","));
writeFileSync(new URL("../reference/sentences-review.csv", import.meta.url), "﻿" + csv.join("\r\n") + "\r\n");
console.log(sentences.length, "sentences");
