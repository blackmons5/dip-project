import test from "node:test";
import assert from "node:assert/strict";
import { fresh, act, snapshot, stageAt, phase } from "../core/game";
import { defaultCategoryCounts, groups, questions } from "../core/dataset";
import {
  defaults,
  gaussian,
  threshold,
  noise,
  pixelate,
  reveal,
} from "../core/dip";
import { metrics } from "../core/metrics";
test("15 soruluk özel lobi, benzersiz dört seçenek ve ortak deste", () => {
  const r = fresh("123456", "host", false, { blur: 0, threshold: 6, pixel: 8, noise: 1 });
  assert.deepEqual(
    groups.map((_, category) => r.deck.filter((q) => q.category === category).length),
    [0, 6, 8, 1],
  );
  assert.equal(new Set(r.deck.map((q) => q.asset)).size, 15);
  for (const q of r.deck) {
    assert.equal(new Set(q.choices).size, 4);
    assert.ok(q.choices.includes(q.name));
  }
  for (const player of ["a", "b"]) act(r, player, "join", 0, -1, player, 0);
  act(r, "host", "next", 0, -1, "", 1000);
  assert.equal(r.start, 3500);
  const a = snapshot(r, "a", r.start),
    b = snapshot(r, "b", r.start);
  assert.deepEqual(a.choices, b.choices);
  assert.equal(a.total, 15);
  assert.equal(a.correct, null);
  assert.equal(a.start, b.start);
  assert.throws(() => act(r, "a", "next", 0, -1, "", r.start + 2000));
  const correct = r.deck[0].choices.indexOf(r.deck[0].name);
  act(r, "a", "answer", 0, correct, "", r.start + 2000);
  assert.equal(r.players.a.score, 80);
  assert.throws(() => act(r, "a", "answer", 0, correct, "", r.start + 7000));
  assert.equal(a.roundMs, 10000);
  assert.equal(phase(r, r.start + 9999), "round");
  assert.equal(phase(r, r.start + 10000), "result");
  assert.throws(() => act(r, "b", "answer", 0, correct, "", r.start + 10000));
  assert.deepEqual(
    [0, 1999, 2000, 4000, 6000, 8000, 9999].map((elapsed) =>
      stageAt(a.start, a.start + elapsed, a.roundMs),
    ),
    [0, 0, 1, 2, 3, 4, 4],
  );
  delete r.roundMs;
  assert.equal(snapshot(r, "host", r.start + 10000).roundMs, 30000);
  assert.equal(phase(r, r.start + 10000), "round");
  assert.equal(phase(r, r.start + 30000), "result");
});
test("Doğru yarışma yanıtı kalan saniyenin 10 katı puan getirir", () => {
  const r = fresh("123456", "host", false);
  const answers = [
    { token: "first", elapsed: 0, earned: 100 },
    { token: "wrong", elapsed: 500, earned: 0 },
    { token: "nine", elapsed: 1000, earned: 90 },
    { token: "last", elapsed: 9999, earned: 10 },
  ];
  for (const { token } of answers) act(r, token, "join", 0, -1, token, 0);
  act(r, "host", "next", 0, -1, "", 1000);
  const { choices, name } = r.deck[0];
  const correct = choices.indexOf(name);
  assert.throws(() => act(r, "first", "answer", 0, correct, "", r.start - 1));
  for (const { token, elapsed, earned } of answers) {
    const choice = token === "wrong" ? (correct + 1) % choices.length : correct;
    act(r, token, "answer", 0, choice, "", r.start + elapsed);
    assert.equal(r.players[token].score, earned);
  }
  const legacy = fresh("654321", "host", false);
  delete legacy.scoreByTime;
  act(legacy, "a", "join", 0, -1, "a", 0);
  act(legacy, "host", "next", 0, -1, "", 1000);
  const legacyCorrect = legacy.deck[0].choices.indexOf(legacy.deck[0].name);
  act(legacy, "a", "answer", 0, legacyCorrect, "", legacy.start + 2000);
  assert.equal(legacy.players.a.score, 800);
});
test("Varsayılan lobi ve geçersiz kategori adetleri", () => {
  const r = fresh("123456", "host", false);
  assert.deepEqual(
    groups.map((_, category) => r.deck.filter((q) => q.category === category).length),
    Object.values(defaultCategoryCounts),
  );
  for (const counts of [
    null,
    { blur: 4, threshold: 4, pixel: 4 },
    { blur: 7, threshold: 1, pixel: 4, noise: 3 },
    { blur: -1, threshold: 6, pixel: 7, noise: 3 },
    { blur: 4.5, threshold: 3.5, pixel: 4, noise: 3 },
    { blur: "4", threshold: 4, pixel: 4, noise: 3 },
    { blur: 4, threshold: 4, pixel: 4, noise: 4 },
    { ...defaultCategoryCounts, extra: 0 },
  ]) {
    assert.throws(() => fresh("123456", "host", false, counts), /Kategori adetleri/);
  }
  act(r, "a", "join", 0, -1, "a", 0);
  act(r, "host", "next", 0, -1, "", 0);
  for (let i = 0; i < 15; i++) {
    act(r, "a", "answer", i, 0, "", r.start + 100);
    act(r, "host", "next", i, 0, "", r.start + 200);
  }
  assert.equal(r.status, "final");
});
test("Tek oyuncuda 26 tur ve final", () => {
  const r = fresh("123456", "host", true);
  assert.equal(r.roundMs, 30000);
  assert.equal(questions.length, 26);
  assert.deepEqual(r.deck.map((q) => q.asset).sort(), questions.map((q) => q.asset).sort());
  for (let i = 0; i < 26; i++) {
    act(r, "host", "answer", i, 0, "", r.start + 100);
    act(r, "host", "next", i, 0, "", r.start + 200);
  }
  assert.equal(r.status, "final");
});
test("DIP, histogram ve ölçümler", () => {
  const im = {
    width: 2,
    height: 2,
    data: new Uint8ClampedArray([
      0, 0, 0, 0, 255, 255, 255, 255, 100, 100, 100, 255, 45, 45, 45, 255,
    ]),
  };
  assert.equal(pixelate(im, { ...defaults, resolution: 1 }).data[0], 100);
  assert.equal(threshold(im, defaults).data[8], 0);
  assert.equal(threshold(im, defaults).data[3], 0);
  assert.ok(gaussian(im, defaults).data[0] > 0);
  assert.deepEqual(noise(im, defaults), noise(im, defaults));
  assert.deepEqual(noise(im, { ...defaults, noise: 0 }), im);
  assert.deepEqual(reveal(im, "threshold", 4, 1), im);
  assert.equal(metrics(im, im).ssim, 1);
  assert.equal(metrics(im, im).psnr, Infinity);
  assert.equal(
    metrics(im, im).hist[0].reduce((a, b) => a + b),
    3,
  );
});
