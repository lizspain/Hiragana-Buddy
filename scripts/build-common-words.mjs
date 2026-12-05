// Build data/ja-common-words.json: the ~1,000 most common Japanese words, for
// the sentence games and wider vocabulary (grades 2–3), plus review sheets for
// a teacher or native speaker in reference/.
//
// Usage:
//   node scripts/build-common-words.mjs <ja_50k.txt> <JMdict_e.xml> [count]
//
// Sources (both CC BY-SA, so the output is too; see data/ATTRIBUTION.md):
//   - Ranking: FrequencyWords 2016 ja_50k.txt (Hermit Dave, from OpenSubtitles),
//     https://github.com/hermitdave/FrequencyWords. Everyday speech, so the
//     particles and endings rank near the top. Its tokeniser splits verbs
//     (言 + っ + た), so each piece is joined back to its dictionary word here.
//   - Readings, meanings, word types: JMdict (EDRDG), https://www.edrdg.org/.
//
// Rules:
//   - A hand-checked grammar core (particles, endings, pointing and question
//     words) is always in, counted from the tokens that spell it.
//   - Single hiragana tokens are verb fragments (て, た, る) unless the core
//     lists them as particles.
//   - A token matches a JMdict word exactly, or as the stem of a verb or
//     い-adjective (分か → 分かる); the most common candidate wins. Stem matches
//     and kanji with several common readings are flagged for review.
//   - JMdict's vulgar, rude/X-rated, derogatory and sensitive words are left
//     out, and so is a short list of words not for young children (BLOCK).
//     Everything left out is listed in the excluded sheet with the reason.
//   - Kana only in the app: `kana` is the reading; `kanji` is kept for later
//     grades and left off for words usually written in kana.

import { readFileSync, writeFileSync } from "node:fs";
import { moraCount } from "../src/engine/kana.ts";

const [freqPath, jmdictPath, countArg] = process.argv.slice(2);
if (!freqPath || !jmdictPath) {
  console.error("usage: node scripts/build-common-words.mjs <ja_50k.txt> <JMdict_e.xml> [count]");
  process.exit(1);
}
const COUNT = Number(countArg ?? 1000);
const root = new URL("..", import.meta.url);

// ---------- grammar core ----------
// kana, English, word type, and the tokens (as the subtitle tokeniser spells
// them) that count towards it. Particles first: they are why this list exists.
const CORE = [
  ["は", "(topic marker)", "particle", ["は"]],
  ["が", "(subject marker); but", "particle", ["が"]],
  ["を", "(object marker)", "particle", ["を"]],
  ["に", "to; at; in (time, place, target)", "particle", ["に"]],
  ["で", "at; in; by means of", "particle", ["で"]],
  ["と", "and; with; (quote)", "particle", ["と"]],
  ["の", "'s; of (possession)", "particle", ["の"]],
  ["も", "too; also", "particle", ["も"]],
  ["へ", "to; towards", "particle", ["へ"]],
  ["か", "(question marker); or", "particle", ["か"]],
  ["ね", "right?; isn't it", "particle", ["ね"]],
  ["よ", "you know; (emphasis)", "particle", ["よ"]],
  ["や", "and (in a list)", "particle", ["や"]],
  ["から", "from; because", "particle", ["から"]],
  ["まで", "until; as far as", "particle", ["まで"]],
  ["より", "than; from", "particle", ["より"]],
  ["だけ", "only; just", "particle", ["だけ"]],
  ["しか", "only (with a negative verb)", "particle", ["しか"]],
  ["など", "and so on", "particle", ["など"]],
  ["くらい", "about; around", "particle", ["くらい", "ぐらい"]],
  ["です", "is; am; are (polite)", "auxiliary", ["です"]],
  ["でした", "was; were (polite)", "auxiliary", ["でした"]],
  ["だ", "is; am; are (plain)", "auxiliary", ["だ"]],
  ["ます", "(polite verb ending)", "auxiliary", ["ます"]],
  ["ました", "(polite past verb ending)", "auxiliary", ["ました"]],
  ["ません", "(polite negative verb ending)", "auxiliary", ["ません"]],
  ["ない", "not (plain negative)", "auxiliary", ["ない"]],
  ["たい", "want to", "auxiliary", ["たい"]],
  ["でしょう", "probably; right?", "auxiliary", ["でしょ", "でしょう"]],
  ["ください", "please (give me; do)", "auxiliary", ["ください", "下さい"]],
  ["これ", "this (one)", "pronoun", ["これ"]],
  ["それ", "that (one)", "pronoun", ["それ"]],
  ["あれ", "that (one) over there", "pronoun", ["あれ"]],
  ["どれ", "which (one)", "pronoun", ["どれ"]],
  ["この", "this ~", "prenoun", ["この"]],
  ["その", "that ~", "prenoun", ["その"]],
  ["あの", "that ~ over there", "prenoun", ["あの"]],
  ["どの", "which ~", "prenoun", ["どの"]],
  ["ここ", "here", "pronoun", ["ここ"]],
  ["そこ", "there", "pronoun", ["そこ"]],
  ["あそこ", "over there", "pronoun", ["あそこ"]],
  ["どこ", "where", "pronoun", ["どこ"]],
  ["なに", "what", "pronoun", ["何", "なに"]],
  ["だれ", "who", "pronoun", ["誰", "だれ"]],
  ["いつ", "when", "pronoun", ["いつ"]],
  ["どう", "how", "adverb", ["どう"]],
  ["どうして", "why", "adverb", ["どうして"]],
  ["なぜ", "why", "adverb", ["なぜ"]],
  ["いくつ", "how many; how old", "noun", ["いくつ"]],
  ["どんな", "what kind of", "prenoun", ["どんな"]],
  ["わたし", "I; me", "pronoun", ["私", "わたし"]],
  ["ぼく", "I; me (boys)", "pronoun", ["僕", "ぼく"]],
  ["あなた", "you", "pronoun", ["あなた"]],
  ["そして", "and then", "conjunction", ["そして"]],
  ["でも", "but", "conjunction", ["でも"]],
  ["だから", "so; that's why", "conjunction", ["だから"]],
  ["それから", "and after that", "conjunction", ["それから"]],
];

// Words not for young children that JMdict doesn't tag (subtitles are full of them).
const BLOCK = new Set([
  "殺す", "死ぬ", "死", "殺人", "死体", "銃", "血", "戦争", "爆弾", "地獄", "悪魔", "酒", "麻薬",
  "刑務所", "犯人", "犯罪", "撃つ", "武器", "敵", "裸", "セックス", "売春", "くそ", "クソ",
  "ちくしょう", "畜生", "馬鹿", "ばか", "バカ", "アホ", "黙る", "お前", "貴様", "てめえ", "野郎",
  "奴", "やつ", "糞", "嘘つき", "地獄", "死ね", "殺", "葬式", "自殺", "誘拐", "盗む", "泥棒",
  "いやらしい", "ちんぽ", "ブス", "ころす", "しぬ", "あんた", "くたばる", "クズ", "ビッチ",
]);
/** Any word written with one of these kanji is left out too (殺し, 死亡, 銃撃). */
const BLOCK_KANJI = /[殺死銃爆撃殴襲刑罪犯暴葬墓酒麻弾拳遺盗狂]/;

// Pieces of endings the tokeniser cut off (でしょう → で + しょう, かった → かっ + た),
// and 無 (from 無理, 無駄), which would otherwise match unrelated words.
// Single kanji cut out of longer words (不可能, 機械, 第一) go too.
const SKIP = new Set(["しょ", "しょう", "しよう", "しょー", "かっ", "ちゃ", "無", "っ", "機", "不", "性", "大", "員", "室", "第", "我", "士", "戦", "未", "非", "超",
  "対", "再", "発", "真", "全", "号", "式", "局", "線", "地", "法", "部", "品", "礼", "得", "主", "器", "届", "位"]);

// Fixes for tokens the matcher resolves wrongly; checked by hand. token → JMdict
// form, or "form|reading" where the kanji has several common readings.
const OVERRIDE = {
  言: "言う", 行: "行く", 知: "知る", 来: "来る", 分か: "分かる", 聞: "聞く", 持: "持つ", 見: "見る",
  出来: "出来る", 思: "思う", 待: "待つ", 帰: "帰る", 入: "入る", 話: "話す", 会: "会う", 考: "考える",
  使: "使う", 取: "取る", 出: "出る", 書: "書く", 食: "食べる", 飲: "飲む", 買: "買う", 作: "作る",
  教: "教える", 住: "住む", 働: "働く", 遊: "遊ぶ", 読: "読む", 立: "立つ", 座: "座る", 歩: "歩く",
  走: "走る", 寝: "寝る", 起: "起きる", 呼: "呼ぶ", 探: "探す", 助: "助ける", 頼: "頼む", 始: "始める",
  終: "終わる", 止: "止める", 開: "開ける", 閉: "閉める", 着: "着る", 忘: "忘れる", 覚: "覚える",
  信: "信じる", 違: "違う", 感: "感じる", 決: "決める", 続: "続ける", 返: "返す", 送: "送る",
  払: "払う", 戻: "戻る", 置: "置く", 落: "落ちる", 降: "降りる", 乗: "乗る", 泣: "泣く", 笑: "笑う",
  怒: "怒る", 愛: "愛", 好: "好き", 嫌: "嫌い", 欲: "欲しい", 良: "良い", 悪: "悪い", 早: "早い",
  遅: "遅い", 大き: "大きい", 小さ: "小さい", 新し: "新しい", 古: "古い", 高: "高い", 安: "安い",
  長: "長い", 短: "短い", 多: "多い", 少な: "少ない", 強: "強い", 弱: "弱い", 楽し: "楽しい",
  嬉し: "嬉しい", 悲し: "悲しい", 怖: "怖い", 美し: "美しい", 優し: "優しい", 難し: "難しい",
  正し: "正しい", 忙し: "忙しい", 寒: "寒い", 暑: "暑い", 痛: "痛い", 若: "若い", 近: "近い", 遠: "遠い",
  上: "上|うえ", 下: "下|した", 中: "中|なか", 外: "外|そと", 前: "前|まえ", 後: "後|あと", 一: "一|いち",
  二: "二|に", 三: "三|さん", 日: "日|ひ", 人: "人|ひと", 方: "方|ほう", 事: "事|こと", 気: "気|き",
  手: "手|て", 目: "目|め", 分: "分|ふん", 申: "申す", 生: "生きる", 並: "並ぶ", 物: "物|もの",
  者: "者|もの", 年: "年|とし", 今: "今|いま", 時: "時|とき", 家: "家|いえ", 金: "金|かね",
  間: "間|あいだ", 先: "先|さき", 達: "達|たち", 様: "様|さま", 度: "度|ど", 所: "所|ところ",
  見つけ: "見つける", 降: "降りる", 追: "追う", 嫌が: "嫌がる", 分かれ: "分かる", 立ち: "立つ",
  他: "他|ほか", 主: "主|おも", 直: "直ぐ", 代: "代|だい", 有: "有る", 願: "願う", 場: "場|ば",
  街: "街|まち", 空: "空|そら", かけ: "掛ける", 行け: "行く", うま: "うまい", 頭: "頭|あたま", 動: "動く", 悪: "悪い|わるい", 良: "良い|いい", 居: "居る|いる", くる: "来る|くる", 本: "本|ほん", 子: "子|こ",
};

// ---------- JMdict ----------
const POS = [
  [/^(v1|v1-s|v5.*|vk|vz|vs-i|vs-s|vs-c|v2.*|v4.*|vn|vr|vt|vi)$/, "verb"],
  [/^adj-i$|^adj-ix$/, "i-adjective"],
  [/^adj-na$/, "na-adjective"],
  [/^adj-no$|^adj-t$|^adj-f$/, "noun"],
  [/^adj-pn$/, "prenoun"],
  [/^adv(-to)?$/, "adverb"],
  [/^prt$/, "particle"],
  [/^(aux|aux-v|aux-adj|cop)$/, "auxiliary"],
  [/^conj$/, "conjunction"],
  [/^int$/, "interjection"],
  [/^ctr$/, "counter"],
  [/^suf$/, "suffix"],
  [/^pref$/, "prefix"],
  [/^pn$/, "pronoun"],
  [/^num$/, "number"],
  [/^exp$/, "expression"],
  [/^(n|n-adv|n-t|n-pr|n-suf|n-pref|vs)$/, "noun"],
];
const GRAMMAR_POS = new Set(["particle", "auxiliary", "conjunction", "pronoun", "prenoun", "suffix", "prefix", "counter"]);
const COMMON = /^(news1|ichi1|spec1|spec2|gai1)$/;
const BAD_MISC = new Set(["vulg", "X", "derog", "sens"]);
const ents = (s) => [...s.matchAll(/&([^;]+);/g)].map((m) => m[1]);
const all = (s, tag) => [...s.matchAll(new RegExp(`<${tag}>([^<]*)</${tag}>`, "g"))].map((m) => m[1]);

console.error("reading JMdict…");
const xml = readFileSync(jmdictPath, "utf8");
const entries = [];
for (const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
  const e = m[1];
  const k = [...e.matchAll(/<k_ele>([\s\S]*?)<\/k_ele>/g)].map((x) => ({ text: all(x[1], "keb")[0], pri: all(x[1], "ke_pri") }));
  const r = [...e.matchAll(/<r_ele>([\s\S]*?)<\/r_ele>/g)].map((x) => ({
    text: all(x[1], "reb")[0],
    pri: all(x[1], "re_pri"),
    restr: all(x[1], "re_restr"),
    nokanji: x[1].includes("<re_nokanji"),
  }));
  const senses = [...e.matchAll(/<sense>([\s\S]*?)<\/sense>/g)].map((x) => ({
    pos: all(x[1], "pos").flatMap(ents),
    misc: all(x[1], "misc").flatMap(ents),
    gloss: all(x[1], "gloss"),
  }));
  // A sense without <pos> repeats the one before it.
  senses.forEach((s, i) => (s.pos.length || i === 0 ? 0 : (s.pos = senses[i - 1].pos)));
  const pri = [...k, ...r].flatMap((x) => x.pri);
  const nf = Math.min(...pri.filter((p) => /^nf\d+$/.test(p)).map((p) => +p.slice(2)), 99);
  const common = pri.some((p) => COMMON.test(p));
  // Common words JMdict ranks by its older lists only (no newspaper band) count as
  // fairly common, not as the rarest band.
  entries.push({
    seq: all(e, "ent_seq")[0],
    k,
    r,
    senses,
    common,
    score: common ? (nf === 99 ? 30 : nf) : 100 + nf,
    uk: senses[0]?.misc.includes("uk") ?? false,
    bad: senses.slice(0, 2).some((s) => s.misc.some((x) => BAD_MISC.has(x))),
  });
}
console.error(`${entries.length} entries`);

const byForm = new Map();
const byStem = new Map();
const add = (map, key, e) => (map.get(key) ?? map.set(key, []).get(key)).push(e);
const isHira = (s) => /^[ぁ-ゟ]+$/.test(s);
for (const e of entries) {
  for (const x of [...e.k, ...e.r]) add(byForm, x.text, e);
  const pos0 = e.senses[0]?.pos ?? [];
  if (!e.common || !pos0.some((p) => /^(v1|v5|vk|vz|adj-i)/.test(p))) continue;
  for (const x of [...e.k, ...e.r]) {
    for (let i = 1; i < x.text.length; i++) if (isHira(x.text.slice(i))) add(byStem, x.text.slice(0, i), e);
  }
}

const posOf = (e) => {
  for (const p of e.senses[0]?.pos ?? []) for (const [re, name] of POS) if (re.test(p)) return name;
  return "expression";
};
/** The reading for this entry as written `form` (a keb or reb). */
function readingOf(e, form) {
  if (e.r.some((r) => r.text === form)) return form;
  const ok = e.r.filter((r) => !r.nokanji && (!r.restr.length || r.restr.includes(form)));
  return (ok.find((r) => r.pri.some((p) => COMMON.test(p))) ?? ok[0] ?? e.r[0]).text;
}
const glossOf = (e) => e.senses[0].gloss.slice(0, 3).join("; ");
const isJapanese = (t) => /^[ぁ-ゟァ-ヺー一-鿿々]+$/.test(t);
const better = (a, b) => (a.common !== b.common ? (a.common ? a : b) : a.score <= b.score ? a : b);

// ---------- resolve tokens ----------
const coreByToken = new Map();
const lemmas = new Map(); // key → lemma
CORE.forEach(([kana, en, pos, tokens], i) => {
  const l = { key: `core:${kana}`, kana, en, pos, grammar: true, count: 0, tokens: [], core: i, flags: [] };
  lemmas.set(l.key, l);
  for (const t of tokens) coreByToken.set(t, l);
});
const excluded = new Map(); // form → { reason, count }
const exclude = (form, reason, count) => {
  const x = excluded.get(form) ?? { reason, count: 0 };
  x.count += count;
  excluded.set(form, x);
};

const lines = readFileSync(freqPath, "utf8").split(/\r?\n/);
for (const line of lines) {
  const [tok, n] = line.split(" ");
  const count = Number(n);
  if (!tok || !count) continue;
  const core = coreByToken.get(tok);
  if (core) {
    core.count += count;
    core.tokens.push(tok);
    continue;
  }
  if (!isJapanese(tok) || (tok.length === 1 && !/[一-鿿]/.test(tok)) || SKIP.has(tok)) continue;
  if (BLOCK.has(tok)) {
    exclude(tok, "not for young children", count);
    continue;
  }

  let pick, how, wantReading;
  if (OVERRIDE[tok]) {
    const [f, reading] = OVERRIDE[tok].split("|");
    wantReading = reading;
    const cands = (byForm.get(f) ?? []).filter((e) => !e.bad && (!reading || e.r.some((r) => r.text === reading)));
    pick = cands.reduce((a, b) => (a ? better(a, b) : b), null);
    how = "override";
  } else {
    const kanaTok = !/[一-鿿々]/.test(tok);
    // A lone kanji is usually a piece of a longer word (実 from 実は, 学 from 学校): it
    // counts only as a word on JMdict's basic list (ichi1), unless OVERRIDE says.
    const lone = tok.length === 1;
    const exact = (byForm.get(tok) ?? []).filter(
      (e) =>
        e.common &&
        (!kanaTok || !e.k.length || e.uk || /[ァ-ヺ]/.test(tok)) &&
        (!lone || e.k.some((k) => k.text === tok && k.pri.includes("ichi1"))),
    );
    const best = (list) => list.reduce((a, b) => (a ? better(a, b) : b), null);
    // A common exact match wins. Otherwise the token is a verb or adjective stem:
    // the word with the shortest ending wins (立 → 立つ, not 立ち寄る), a kana
    // token only matching words usually written in kana (くれ → くれる, not 暮れる).
    pick = best(exact);
    how = "exact";
    // 逃げ, 見え, 考え: the stem of a common る-verb, which is what the subtitles meant.
    const verb = best((byForm.get(tok + "る") ?? []).filter((e) => e.common && !e.bad && posOf(e) === "verb"));
    if (verb && !kanaTok && (!pick || posOf(pick) === "noun")) (pick = verb), (how = "stem");
    if (!pick && tok.length <= 3 && !lone) {
      const ending = (e) => Math.min(...[...e.k, ...e.r].filter((x) => x.text.startsWith(tok)).map((x) => x.text.length - tok.length));
      const stem = (byStem.get(tok) ?? []).filter((e) => !kanaTok || !e.k.length || e.uk);
      const shortest = Math.min(...stem.map(ending));
      pick = best(stem.filter((e) => ending(e) === shortest));
      how = "stem";
    }
    if (!pick) continue;
  }
  if (!pick) continue;
  const form = OVERRIDE[tok]?.split("|")[0] ?? (pick.k.some((k) => k.text === tok) || pick.r.some((r) => r.text === tok) ? tok : (pick.k[0] ?? pick.r[0]).text);
  if (pick.bad) {
    exclude(form, "JMdict: vulgar, rude, derogatory or sensitive", count);
    continue;
  }
  const kana = wantReading ?? readingOf(pick, pick.k.some((k) => k.text === form) ? form : pick.r.find((r) => r.text === form)?.text ?? pick.k[0]?.text ?? form);
  const kanji = pick.uk || !pick.k.length ? undefined : pick.k.find((k) => k.text === form)?.text ?? pick.k[0].text;
  if ([kana, kanji, form].some((f) => f && (BLOCK.has(f) || BLOCK_KANJI.test(f)))) {
    exclude(form, "not for young children", count);
    continue;
  }
  // Is this the core word in disguise (e.g. 何 → なに)? Count it there.
  const coreTwin = coreByToken.get(kana);
  if (coreTwin && GRAMMAR_POS.has(posOf(pick))) {
    coreTwin.count += count;
    coreTwin.tokens.push(tok);
    continue;
  }
  const key = `${pick.seq}|${kana}`;
  let l = lemmas.get(key);
  if (!l) {
    const pos = posOf(pick);
    l = { key, kana, kanji, en: glossOf(pick), pos, grammar: GRAMMAR_POS.has(pos), count: 0, tokens: [], flags: [] };
    // Several common words share this kanji with other readings (何 なに/なん, 日 ひ/にち).
    const readings = new Set((byForm.get(form) ?? []).filter((e) => e.common && !e.bad).map((e) => readingOf(e, form)));
    if (/[一-鿿]/.test(form) && readings.size > 1) l.flags.push(`reading: also ${[...readings].filter((r) => r !== kana).join("/")}`);
    lemmas.set(key, l);
  }
  if (how === "stem") l.flags.push(`from fragment ${tok}`);
  l.count += count;
  l.tokens.push(tok);
}

// ---------- rank and write ----------
const ranked = [...lemmas.values()]
  .filter((l) => l.count > 0 || l.core !== undefined)
  .filter((l) => moraCount([...l.kana]) <= 14)
  .sort((a, b) => b.count - a.count);
// The tokeniser splits the polite endings and ない (で+す, ま+す, な+い), so their
// counts are far too low. They are among the most common words in speech: place
// them just after も, and say so in the review sheet.
// Others split the same way (で+も, だ+から, どう+し+て) are common but not top-20
// common: they go just after the 100th word.
const SPLIT = new Set(["です", "でした", "ます", "ました", "ません", "ない"]);
const SPLIT2 = new Set(["たい", "でも", "だから", "ください", "それから", "でしょう", "どうして"]);
const floor = lemmas.get("core:も").count;
const floor2 = [...ranked].sort((a, b) => b.count - a.count)[99].count;
for (const l of ranked) {
  const f = l.core === undefined ? 0 : SPLIT.has(l.kana) ? floor : SPLIT2.has(l.kana) ? floor2 : 0;
  if (f && l.count < f) {
    l.count = f - 1 - l.core / 1000;
    l.flags.push("rank estimated: the subtitle list splits this word");
  }
}
ranked.sort((a, b) => b.count - a.count);
const core = ranked.filter((l) => l.core !== undefined);
const rest = ranked.filter((l) => l.core === undefined).slice(0, COUNT - core.length);
const words = [...core, ...rest].sort((a, b) => b.count - a.count);

// Words the app already pictures (Look & Write, the English dictionary's Japanese words).
const vocab = JSON.parse(readFileSync(new URL("data/vocab-words.json", root), "utf8")).words;
const dict = JSON.parse(readFileSync(new URL("data/en-names-words.json", root), "utf8")).words;
const pictured = new Set([...vocab.map((w) => w.kana.join("")), ...Object.values(dict).map((w) => w.japanese).filter(Boolean)]);

const out = words.map((l, i) => {
  const w = { rank: i + 1, kana: l.kana };
  if (l.kanji && /[一-鿿]/.test(l.kanji)) w.kanji = l.kanji; // not ＯＫ, １
  w.en = l.en;
  w.pos = l.pos;
  if (l.grammar) w.grammar = true;
  if (!l.grammar && pictured.has(l.kana)) w.picture = true; // は the particle isn't は the tooth
  w.mora = moraCount([...l.kana]);
  // Flagged in the review sheet (another reading, rebuilt from a fragment,
  // estimated rank): the app leaves it out until a person has checked it.
  if (l.flags.length) w.review = true;
  return w;
});

const meta = {
  status: "Draft, built by script. Review with a teacher or native speaker before it ships (reference/ja-common-words-review.csv).",
  ranking: "FrequencyWords 2016 ja_50k (Hermit Dave, OpenSubtitles), CC BY-SA 4.0, https://github.com/hermitdave/FrequencyWords",
  dictionary: "JMdict (Electronic Dictionary Research and Development Group), CC BY-SA 4.0, https://www.edrdg.org/edrdg/licence.html",
  licence: "CC BY-SA 4.0 (derived from the two sources above)",
  generatedBy: "scripts/build-common-words.mjs",
  fields: "rank (1 = most common), kana (what the app shows), kanji (for later grades; left off for words usually written in kana), en, pos, grammar (sentence-building word), picture (already pictured in the app), mora, review (flagged in the review sheet; the app skips it until checked)",
};
writeFileSync(new URL("data/ja-common-words.json", root), JSON.stringify({ meta, words: out }, null, 0).replace(/\},\{/g, "},\n{") + "\n");

const csv = (rows) => rows.map((r) => r.map((c) => (/[",\n]/.test(String(c ?? "")) ? `"${String(c).replace(/"/g, '""')}"` : c ?? "")).join(",")).join("\n") + "\n";
writeFileSync(
  new URL("reference/ja-common-words-review.csv", root),
  "﻿" +
    csv([
      ["rank", "kana", "kanji", "english", "pos", "grammar", "picture", "count", "from tokens", "check", "ok? (y/n)", "notes"],
      ...words.map((l, i) => [i + 1, l.kana, out[i].kanji, l.en, l.pos, l.grammar ? "y" : "", out[i].picture ? "y" : "", l.count, [...new Set(l.tokens)].slice(0, 6).join(" "), [...new Set(l.flags)].join("; "), "", ""]),
    ]),
);
writeFileSync(
  new URL("reference/ja-common-words-excluded.csv", root),
  "﻿" + csv([["form", "reason", "count"], ...[...excluded].sort((a, b) => b[1].count - a[1].count).map(([f, x]) => [f, x.reason, x.count])]),
);
console.error(`wrote ${out.length} words (${core.length} grammar core), ${excluded.size} left out, ${out.filter((w) => w.grammar).length} grammar, ${words.filter((l) => l.flags.length).length} flagged`);
