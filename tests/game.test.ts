import test from "node:test";
import assert from "node:assert/strict";
import { fresh, act, snapshot, stageAt, phase } from "../core/game";
import { questions } from "../core/dataset";
import {
  defaults,
  gaussian,
  threshold,
  noise,
  pixelate,
  reveal,
} from "../core/dip";
import { metrics } from "../core/metrics";
test("26 normal ve 5 bonus soru, benzersiz dört seçenek ve ortak deste", (t) => {
  // A predictable shuffle moves a bonus card out of the final five.
  t.mock.method(Math, "random", () => 0);
  const r = fresh("123456", "host", false);
  assert.deepEqual(
    [0, 1, 2, 3, 4].map((c) => questions.filter((q) => q.category === c).length),
    [6, 6, 8, 6, 5],
  );
  assert.ok(r.deck.slice(0, 26).some(q => q.category === 4));
  assert.deepEqual(r.deck.map(q => q.name).sort(), questions.map(q => q.name).sort());
  for (const q of r.deck) {
    assert.equal(new Set(q.choices).size, 4);
    assert.ok(q.choices.includes(q.name));
  }
  for (const player of ["a", "b"]) act(r, player, "join", 0, -1, player, 0);
  act(r, "host", "next", 0, -1, "", 1000);
  const a = snapshot(r, "a", 1000),
    b = snapshot(r, "b", 1000);
  assert.deepEqual(a.choices, b.choices);
  assert.equal(a.correct, null);
  assert.equal(a.start, b.start);
  assert.throws(() => act(r, "a", "next", 0, -1, "", 3000));
  const correct = r.deck[0].choices.indexOf(r.deck[0].name);
  act(r, "a", "answer", 0, correct, "", 7000);
  assert.equal(r.players.a.score, 800);
  assert.throws(() => act(r, "a", "answer", 0, correct, "", 8000));
  assert.equal(phase(r, 31000), "result");
  assert.throws(() => act(r, "b", "answer", 0, correct, "", 31000));
  assert.equal(stageAt(1000, 30999), 4);
});
test("31 tur ve final", () => {
  const r = fresh("123456", "host", true);
  for (let i = 0; i < 31; i++) {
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
