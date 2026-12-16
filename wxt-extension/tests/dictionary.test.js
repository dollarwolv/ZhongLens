import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { indexWords, lookup } from "../lib/dictionary.js";
import { pinyinSyllable } from "../lib/pinyin.js";

function bundledIndex(name) {
  const file = new URL("../public/dictionary/" + name + ".gz", import.meta.url);
  return indexWords(gunzipSync(readFileSync(file)).toString());
}

const mandarin = bundledIndex("cedict");

test("Longest word first, plus shorter matches in either script", () => {
  for (const text of ["中国人来了", "中國人來了"]) {
    const matches = lookup(text, mandarin);
    assert.equal(matches[0].length, 3);
    assert.equal(matches[0].traditional, "中國人");
    assert.ok(matches.some((entry) => entry.simplified === "中国"));
    assert.ok(matches.every((entry) => !entry.jyutping));
  }
  assert.deepEqual(lookup("。", mandarin), []);
});

test("Cantonese includes readings and Cantonese-specific words", () => {
  const cantonese = {
    readings: bundledIndex("cccedict-canto-readings-150923"),
    words: bundledIndex("cccanto-170202"),
  };
  const study = lookup("学习", mandarin, cantonese);
  assert.equal(study[0].jyutping, "hok6 zaap6");
  assert.equal(study.filter((entry) => entry.length === 2).length, 1);
  assert.equal(lookup("你好", mandarin, cantonese)[0].jyutping, "nei5 hou2");
  assert.equal(lookup("唔該", mandarin, cantonese)[0].jyutping, "m4 goi1");
  assert.equal(lookup("银行", mandarin, cantonese)[0].jyutping, "ngan4 hong4");
});

test("Pinyin marks the right vowel and leaves neutral tones unmarked", () => {
  const syllables = ["xue2", "xi2", "nu:3", "liu2", "gui4", "kou3", "ma5"];
  assert.deepEqual(
    syllables.map((s) => pinyinSyllable(s).text),
    ["xué", "xí", "nǚ", "liú", "guì", "kǒu", "ma"],
  );
});
