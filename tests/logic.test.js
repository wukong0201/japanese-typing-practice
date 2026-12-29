'use strict';
/* Run with: node tests/logic.test.js  (no dependencies) */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const app = require('../app.js');
const sample = require('../data/sample-sentences.js');

let passed = 0;
function check(name, fn) { fn(); passed++; console.log('ok -', name); }

check('embedded sample has 40 sentences with consistent words/reading/text', () => {
  assert.strictEqual(sample.length, 40);
  for (const s of sample) {
    assert.strictEqual(s.words.map(w => w.t).join(''), s.text, s.text);
    assert.strictEqual(s.words.map(w => w.r).join(''), s.reading, s.text);
    assert.ok(s.translation.length > 0, s.text);
    assert.ok(s.category.length > 0, s.text);
  }
  assert.strictEqual(new Set(sample.map(s => s.text)).size, 40);
});

check('every embedded sentence is completable in romaji mode via its displayed romaji', () => {
  for (const s of sample) {
    const tokens = app.sentenceTokens(s);
    const canonical = tokens.map(t => t.options[0]).join('');
    const r = app.matchRomaji(tokens, canonical);
    assert.strictEqual(r.valid, true, s.text + ' / ' + canonical);
    assert.strictEqual(r.complete, true, s.text + ' / ' + canonical);
    // a proper prefix is valid but not complete
    const prefix = app.matchRomaji(tokens, canonical.slice(0, 3));
    assert.strictEqual(prefix.valid, true, s.text);
    assert.strictEqual(prefix.complete, false, s.text);
  }
});

check('romaji rules: nn, doubled consonant, wo/o, wa/ha, e/he, period', () => {
  const s = sample[2]; // すみません、この電車は空港へ行きますか。
  const tokens = app.sentenceTokens(s);
  assert.strictEqual(app.matchRomaji(tokens, 'sumimasenn,konodennshahakuukouheikimasuka.').complete, true);
  assert.strictEqual(app.matchRomaji(tokens, 'sumimasen,konodenshawakuukooueikimasuka.').valid, false); // wrong kana path
  assert.strictEqual(app.matchRomaji(tokens, 'sumimasenn,konodennshawakuukoueikimasuka.').complete, true);
  const wait = { text: 'ちょっと待ってください。', reading: 'ちょっとまってください。',
    words: [{ t: 'ちょっと', r: 'ちょっと' }, { t: '待ってください', r: 'まってください' }, { t: '。', r: '。' }] };
  assert.strictEqual(app.matchRomaji(app.sentenceTokens(wait), 'chottomattekudasai.').complete, true);
  assert.strictEqual(app.matchRomaji(app.sentenceTokens(wait), 'chotomatekudasai.').valid, false);
  const tea = sample[3]; // コンビニで温かいお茶を買いました。
  assert.strictEqual(app.matchRomaji(app.sentenceTokens(tea), 'konnbinideatatakaiochawokaimashita.').complete, true);
  assert.strictEqual(app.matchRomaji(app.sentenceTokens(tea), 'konnbinideatatakaiochaokaimashita.').complete, true);
});

check('wrong romaji input is invalid (error state)', () => {
  const tokens = app.sentenceTokens(sample[0]);
  assert.strictEqual(app.matchRomaji(tokens, 'ohayougozaimasu.kyounoiitenki').valid, false);
  assert.strictEqual(app.matchRomaji(tokens, 'xyz').valid, false);
  assert.strictEqual(app.matchRomaji(tokens, '').valid, true);
});

check('IME mode accepts original, all-kana, and hiragana-for-katakana', () => {
  const s = sample[3];
  assert.strictEqual(app.matchIme(s, s.text).complete, true);
  assert.strictEqual(app.matchIme(s, s.reading).complete, true);
  assert.strictEqual(app.matchIme(s, 'こんびにで温かいお茶を買いました。').complete, true);
  assert.strictEqual(app.matchIme(s, 'こんびにで').valid, true);
  assert.strictEqual(app.matchIme(s, 'こんびにに').valid, false);
  // ASCII period accepted for 。
  assert.strictEqual(app.matchIme(s, s.reading.replace('。', '.')).complete, true);
});

check('CSV import parses the shipped sample file (6 sentences, none in embedded set)', () => {
  const csv = fs.readFileSync(path.join(__dirname, '..', 'sample-sentences.csv'), 'utf8');
  const parsed = app.parseImport(csv, 'sample-sentences.csv');
  assert.strictEqual(parsed.error, null);
  assert.strictEqual(parsed.sentences.length, 6);
  assert.strictEqual(parsed.skipped, 0);
  const embedded = new Set(sample.map(app.sentenceKey));
  for (const s of parsed.sentences) assert.ok(!embedded.has(app.sentenceKey(s)), s.text);
  // importing adds to the count: 40 -> 46
  assert.strictEqual(sample.length + parsed.sentences.length, 46);
});

check('JSON import parses the shipped sample file and matches the CSV one', () => {
  const json = fs.readFileSync(path.join(__dirname, '..', 'sample-sentences.json'), 'utf8');
  const csv = fs.readFileSync(path.join(__dirname, '..', 'sample-sentences.csv'), 'utf8');
  const a = app.parseImport(json, 'sample-sentences.json').sentences;
  const b = app.parseImport(csv, 'sample-sentences.csv').sentences;
  assert.deepStrictEqual(a.map(s => s.text), b.map(s => s.text));
  assert.deepStrictEqual(a.map(s => s.reading), b.map(s => s.reading));
});

check('import tolerates quoted commas, missing optional fields, bad rows', () => {
  const csv = 'category,text,reading,translation,words\n' +
    '日常,"今日は、いい天気です。",きょうは、いい天気です。,"今天,天气很好",今日:きょう|は|、|いい|天気:てんき|です|。\n' +
    '日常,,,,\n';
  const parsed = app.parseImport(csv, 'x.csv');
  assert.strictEqual(parsed.sentences.length, 1);
  assert.strictEqual(parsed.skipped, 1);
  assert.strictEqual(parsed.sentences[0].translation, '今天,天气很好');
  const minimal = app.parseImport('[{"text":"猫が好きです。"}]', 'x.json');
  assert.strictEqual(minimal.sentences.length, 1);
  assert.strictEqual(minimal.sentences[0].category, '未分类');
  assert.strictEqual(app.parseImport('{not json', 'x.json').error !== null, true);
});

check('katakana reading conversion keeps long-vowel mark', () => {
  assert.strictEqual(app.katakanaToHiragana('コンピューター'), 'こんぴゅーたー');
});

console.log('\n' + passed + ' checks passed');
