// The draft sentence list for the sentence games (docs/SENTENCE-GAMES.md).
// Find & Fill never gaps a noun (Liz, Dec 5): the missing word is a verb,
// adjective, adverb or particle, what grades 2–3 need most.
// Run: node scripts/sentences-src.mjs → data/sentences.json and
// reference/sentences-review.csv. Draft by Claude, Dec 5 2026: every sentence
// waits for a teacher's or native speaker's check (review: true).
import { writeFileSync } from "node:fs";

// [cards (spaces), gap index, choices (answer first), picture, English]
const S = {
  1: [
    ["ねこ が います", 2, "います あります です", "neko.webp", "There is a cat."],
    ["いぬ が います", 2, "います あります です", "inu.webp", "There is a dog."],
    ["とり が います", 2, "います あります です", "tori.webp", "There is a bird."],
    ["うさぎ が います", 2, "います あります です", "usagi.webp", "There is a rabbit."],
    ["さかな が います", 2, "います あります です", "sakana.webp", "There is a fish."],
    ["りんご が あります", 2, "あります います です", "ringo.webp", "There is an apple."],
    ["かさ が あります", 2, "あります います です", "kasa.webp", "There is an umbrella."],
    ["はこ が あります", 2, "あります います です", "hako.webp", "There is a box."],
  ],
  2: [
    ["ぞう は おおきい です", 2, "おおきい ちいさい かるい", "zou.webp", "The elephant is big."],
    ["とり は ちいさい です", 2, "ちいさい おおきい おもい", "tori.webp", "The bird is small."],
    ["くま は おおきい です", 2, "おおきい ちいさい かるい", "kuma.webp", "The bear is big."],
    ["りんご は あかい です", 2, "あかい あおい くろい", "ringo.webp", "The apple is red."],
    ["うみ は あおい です", 2, "あおい あかい くろい", "umi.webp", "The sea is blue."],
    ["いちご は あかい です", 2, "あかい あおい くろい", "ichigo.webp", "The strawberry is red."],
    ["かめ は おそい です", 2, "おそい はやい あかい", "kame.webp", "The turtle is slow."],
    ["あかちゃん は ちいさい です", 2, "ちいさい おおきい ながい", "akachan.webp", "The baby is small."],
  ],
  3: [
    ["りんご を たべます", 2, "たべます のみます うたいます", "ringo.webp", "(I) eat an apple."],
    ["みず を のみます", 2, "のみます たべます きります", "mizu.webp", "(I) drink water."],
    ["うた を うたいます", 2, "うたいます たべます なげます", "uta.webp", "(I) sing a song."],
    ["ほし を みます", 2, "みます たべます のみます", "hoshi.webp", "(I) look at the stars."],
    ["かみ を きります", 2, "きります のみます うたいます", "kami.webp", "(I) cut paper."],
    ["おべんとう を たべます", 2, "たべます のみます うたいます", "obentou.webp", "(I) eat my box lunch."],
    ["たま を なげます", 2, "なげます のみます うたいます", "tama.webp", "(I) throw a ball."],
    ["こま を まわします", 2, "まわします たべます のみます", "koma.webp", "(I) spin a top."],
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
  7: [
    ["ぞう は とても おおきい です", 2, "とても たくさん ゆっくり", "zou.webp", "The elephant is very big."],
    ["あかちゃん は とても ちいさい です", 2, "とても たくさん ゆっくり", "akachan.webp", "The baby is very small."],
    ["いちご は とても あまい です", 2, "とても たくさん ゆっくり", "ichigo.webp", "Strawberries are very sweet."],
    ["かめ は ゆっくり あるきます", 2, "ゆっくり とても ちいさい", "kame.webp", "The turtle walks slowly."],
    ["うさぎ は はやく はしります", 2, "はやく とても おおきい", "usagi.webp", "The rabbit runs fast."],
    ["りんご が たくさん あります", 2, "たくさん とても ゆっくり", "ringo.webp", "There are lots of apples."],
    ["ほし が たくさん あります", 2, "たくさん とても ゆっくり", "hoshi.webp", "There are lots of stars."],
    ["とり が たくさん います", 2, "たくさん とても ゆっくり", "tori.webp", "There are lots of birds."],
  ],
};
const STAGE_NOTE = {
  1: "N が います / あります: the verb is missing (います for living things, あります for things)",
  2: "N は Adj です: the describing word is missing",
  3: "N を V ます: the verb is missing",
  4: "N が すき / きらい です: the particle が is missing",
  5: "Place に N が います / あります: the particle に is missing",
  6: "Questions: the particle は is missing",
  7: "Adverbs: とても, たくさん, ゆっくり, はやく is missing",
};

/** What kind of word each stage's gap is: never a noun. */
const GAP_KIND = { 1: "verb", 2: "adjective", 3: "verb", 4: "particle", 5: "particle", 6: "particle", 7: "adverb" };

const sentences = [];
for (const [stage, rows] of Object.entries(S))
  rows.forEach(([text, gap, choices, picture, en], i) =>
    sentences.push({ id: `s${stage}-${String(i + 1).padStart(2, "0")}`, stage, cards: text.split(" "), gap, gapKind: GAP_KIND[stage], choices: choices.split(" "), picture, en, review: true }),
  );
writeFileSync(
  new URL("../data/sentences.json", import.meta.url),
  JSON.stringify(
    {
      meta: {
        source: "Draft by Claude (Dec 2026) for docs/SENTENCE-GAMES.md, from words Look & Write has pictures for and the grammar core of ja-common-words.json. review: true until a teacher or native speaker checks it. Built by scripts/sentences-src.mjs.",
        stages: STAGE_NOTE,
        fields: "cards: the sentence's words in order (one card each, particles their own card); gap: the card Find & Fill leaves out (never a noun: gapKind is verb, adjective, adverb or particle); choices: the cards offered there, the answer first; picture: a Look & Write picture (public/vocab/).",
      },
      sentences,
    },
    null,
    1,
  ) + "\n",
);
const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
const csv = ["id,stage,sentence,missing word,kind,choices,picture,English,ok? (y/n),notes"];
for (const s of sentences) csv.push([s.id, s.stage, s.cards.join(" ") + "。", s.cards[s.gap], s.gapKind, s.choices.join(" / "), s.picture, s.en, "", ""].map(q).join(","));
writeFileSync(new URL("../reference/sentences-review.csv", import.meta.url), "﻿" + csv.join("\r\n") + "\r\n");
console.log(sentences.length, "sentences");
