import { test } from "node:test";
import assert from "node:assert/strict";
import { phraseSpans, wordAt, wordTokens } from "../lib/karaoke.ts";

test("wordTokens splits on whitespace and tags links and vocab", () => {
  const toks = wordTokens("A goal can guide you, but the routine does the work.", {
    phrases: ["goal", "routine"],
    vocab: [{ term: "routine", uz: "tartib", example: "" }],
  });
  assert.equal(toks.length, 11);
  assert.equal(toks.map((t) => t.text + t.ws).join(""), "A goal can guide you, but the routine does the work.");
  assert.equal(toks[1].link, 0);
  assert.equal(toks[7].link, 1);
  assert.equal(toks[7].vocab, 0);
  assert.equal(toks[0].link, undefined);
});

test("phraseSpans prefers whole words and handles Uzbek apostrophes", () => {
  const uz = "Maqsad yo‘l ko‘rsatishi mumkin, ammo natijaga olib boradigan narsa — kundalik tartibingiz.";
  const [s] = phraseSpans(uz, ["kundalik tartibingiz"]);
  assert.equal(uz.slice(s.start, s.end), "kundalik tartibingiz");
  const [a] = phraseSpans("act and react", ["act"]);
  assert.equal(a.start, 0);
});

test("wordAt finds the spoken word", () => {
  const starts = [1, 1.4, 2, 2.6];
  assert.equal(wordAt(starts, 0.5), -1);
  assert.equal(wordAt(starts, 1.0), 0);
  assert.equal(wordAt(starts, 1.99), 2);
  assert.equal(wordAt(starts, 9), 3);
  assert.equal(wordAt(undefined, 1), -1);
});
