import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { reveal, type Raster } from "../core/dip";
import {
  alphaMask,
  coverage,
  fillHoles,
  largestComponent,
  otsuMask,
  otsuThreshold,
  revealWithSilhouette,
  segment,
  SILHOUETTE_COLOR,
} from "../core/silhouette";
import { geometricParams, revealGeometric, strengthSchedule } from "../core/schedule";
import { canny, edgeHint } from "../core/edges";
import { highFreqRatio, spectrumImage, ssim } from "../core/analysis";
import { gaussian, noise, defaults } from "../core/dip";

/** Düz gri (200) zemin üzerinde turuncu daire + doğru maske. transparent: daire dışı şeffaf. */
function scene(transparent = false, w = 160, h = 120, bg = 200) {
  const data = new Uint8ClampedArray(w * h * 4),
    truth = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const inside = (x - 80) ** 2 + (y - 60) ** 2 <= 35 ** 2,
        i = 4 * (y * w + x);
      data.set(inside ? [230, 120, 30, 255] : [bg, bg, bg, transparent ? 0 : 255], i);
      truth[y * w + x] = inside ? 255 : 0;
    }
  return { im: { width: w, height: h, data } as Raster, truth };
}

const iou = (a: Uint8Array, b: Uint8Array) => {
  let inter = 0,
    union = 0;
  for (let i = 0; i < a.length; i++) {
    inter += a[i] && b[i] ? 1 : 0;
    union += a[i] || b[i] ? 1 : 0;
  }
  return inter / Math.max(1, union);
};

const px = (im: Raster, x: number, y: number) =>
  Array.from(im.data.slice(4 * (y * im.width + x), 4 * (y * im.width + x) + 3));

test("Otsu eşiği iki tepeli histogramı ortadan böler", () => {
  const values = [...Array(500).fill(40), ...Array(500).fill(200)];
  const t = otsuThreshold(values);
  assert.ok(t >= 40 && t < 200);
});

test("Otsu maskesi daireyi bulur, kenarı beyaz olunca sınıfları ters çevirir", () => {
  const { im, truth } = scene();
  const { mask, threshold, steps } = otsuMask(im);
  assert.ok(iou(mask, truth) > 0.95, "IoU");
  assert.ok(threshold > 100 && threshold < 200);
  for (const k of ["gray", "smooth", "binary", "opened", "closed", "largest", "mask"])
    assert.ok(k in steps);
});

test("en büyük bileşen ve delik doldurma", () => {
  const w = 10,
    h = 10,
    m = new Uint8Array(w * h);
  for (let y = 2; y < 8; y++) for (let x = 2; x < 8; x++) m[y * w + x] = 255;
  m[5 * w + 5] = 0; // delik
  m[0] = 255; // kopuk tek piksel
  const big = largestComponent(m, w, h);
  assert.equal(big[0], 0);
  assert.equal(fillHoles(big, w, h)[5 * w + 5], 255);
});

test("alfa maskesi şeffaf PNG'de seçilir, opak görüntüde yoktur", () => {
  const { im, truth } = scene(true);
  assert.equal(iou(alphaMask(im)!, truth), 1);
  assert.equal(segment(im)!.method, "alpha");
  assert.equal(alphaMask(scene(false).im), null);
  assert.equal(segment(scene(false).im, "alpha"), null);
  assert.equal(segment(scene(false).im, "otsu")!.method, "otsu");
  assert.ok(Math.abs(coverage(truth) - (Math.PI * 35 ** 2) / (160 * 120)) < 0.01);
});

test("siluetli aşamalar: 0 siluet, 1–3 bozulmuş nesne, 4 orijinal; arka plan ışınlı", () => {
  const { im } = scene(true);
  const s0 = revealWithSilhouette(im, "blur", 0, 7);
  assert.deepEqual(px(s0, 80, 60), [...SILHOUETTE_COLOR]);
  assert.notDeepEqual(px(s0, 2, 2), [200, 200, 200]); // ışınlı arka plan
  assert.equal(s0.data[3], 255); // opak
  const s4 = revealWithSilhouette(im, "blur", 4, 7);
  assert.deepEqual(px(s4, 80, 60), [230, 120, 30]);
  assert.deepEqual(px(s4, 2, 2), px(s0, 2, 2)); // aynı arka plan
  const s2 = revealWithSilhouette(im, "threshold", 2, 7);
  assert.deepEqual(px(s2, 80, 60), px(reveal(im, "threshold", 2, 7), 80, 60));
});

test("maske yoksa (fotoğraf) reveal ile birebir aynı", () => {
  const { im } = scene(false);
  for (let stage = 0; stage < 5; stage++)
    assert.deepEqual(revealWithSilhouette(im, "pixel", stage, 3).data, reveal(im, "pixel", stage, 3).data);
});

test("geometrik takvim sabit oranla azalır", () => {
  const v = strengthSchedule(32, 2, 5);
  assert.ok(Math.abs(v[0] - 32) < 1e-9 && Math.abs(v[4] - 2) < 1e-9);
  const r = v.slice(1).map((x, i) => x / v[i]);
  assert.ok(Math.max(...r) - Math.min(...r) < 1e-9);
  assert.ok(geometricParams("pixel", 0, 1).resolution < geometricParams("pixel", 3, 1).resolution);
  assert.ok(geometricParams("blur", 0, 1).sigma > geometricParams("blur", 3, 1).sigma);
  const { im } = scene();
  assert.deepEqual(revealGeometric(im, "noise", 4, 1).data, im.data);
});

test("Canny dairenin kenarını bulur, ipucu görseli iki renklidir", () => {
  const { im, truth } = scene();
  // Açık zeminde (medyan 200) otomatik üst eşik 255'e dayanır; Python sürümü de 0 kenar bulur.
  const edges = canny(im, 50, 150);
  let onBorder = 0,
    total = 0;
  for (let y = 1; y < 119; y++)
    for (let x = 1; x < 159; x++) {
      const p = y * 160 + x;
      if (!edges[p]) continue;
      total++;
      if (truth[p] !== truth[p + 1] || truth[p] !== truth[p - 1] || truth[p] !== truth[p + 160] || truth[p] !== truth[p - 160] ||
          truth[p + 2] !== truth[p - 2] || truth[p + 320] !== truth[p - 320])
        onBorder++;
    }
  assert.ok(total > 100 && onBorder / total > 0.9);
  const dark = scene(false, 160, 120, 60); // koyu zemin: otomatik eşikler çalışır
  let auto = 0;
  for (const v of canny(dark.im)) auto += v ? 1 : 0;
  assert.ok(auto > 100);
  const hint = edgeHint(dark.im, dark.truth);
  const colors = new Set<string>();
  for (let i = 0; i < hint.data.length; i += 4) colors.add(hint.data.slice(i, i + 3).join());
  assert.equal(colors.size, 2);
});

test("pencereli SSIM ve yüksek frekans oranı", () => {
  const { im } = scene();
  assert.ok(Math.abs(ssim(im, im) - 1) < 1e-6);
  assert.ok(ssim(im, noise(im, { ...defaults, noise: 60, salt: false })) < 0.6);
  const base = highFreqRatio(im);
  assert.ok(highFreqRatio(gaussian(im, { ...defaults, sigma: 4, kernel: 25 })) < base);
  assert.ok(highFreqRatio(noise(im, { ...defaults, noise: 40, salt: false })) > base);
  const spec = spectrumImage(im);
  assert.equal(spec.width, 256);
  assert.equal(spec.data.length, 256 * 256 * 4);
});

test("gerçek Pokémon görselinde alfa siluet çıkar", async () => {
  const { data, info } = await sharp("assets/threshold-0.png")
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const im = { width: info.width, height: info.height, data: new Uint8ClampedArray(data) };
  const seg = segment(im);
  assert.equal(seg?.method, "alpha");
  const cov = coverage(seg!.mask);
  assert.ok(cov > 0.1 && cov < 0.9);
  const s0 = revealWithSilhouette(im, "threshold", 0, 47);
  assert.equal(s0.width, im.width);
});
