/**
 * Geometrik (logaritmik) seviye takvimi — Kim Bu Gölge? dip/hiding.py'den.
 *
 * Neden doğrusal değil? Algı oransaldır (Weber–Fechner): σ'nın 14'ten 12'ye inmesi
 * neredeyse fark edilmez, 3'ten 1,5'e inmesi ise çok belirgindir. Geometrik adımlarla
 * her aşamada benzer büyüklükte "algısal" bir iyileşme elde edilir.
 */
import { defaults, processors, type Method, type Params, type Raster } from "./dip";

/** En güçlüden en zayıfa geometrik azalan `count` değer: vMax · (vMin/vMax)^(i/(count−1)). */
export function strengthSchedule(vMax: number, vMin: number, count: number): number[] {
  if (count <= 0) return [];
  vMax = Math.max(vMax, vMin);
  if (count === 1) return [vMax];
  const ratio = vMin / vMax;
  return Array.from({ length: count }, (_, i) => vMax * ratio ** (i / (count - 1)));
}

/** Her yöntemin [en güçlü, en zayıf] değeri (4 bozulmuş aşama için). */
export const ranges: Record<Method, [number, number]> = {
  blur: [14, 2], // Gauss sigma
  threshold: [255, 65], // eşik: yüksek = neredeyse tamamen siyah
  pixel: [5, 32], // uzun kenar çözünürlüğü: küçük = iri bloklar
  noise: [255 * 0.97, 255 * 0.3], // tuz-biber: bozulan piksel oranı × 255
};

/**
 * Aşama 0–3 için parametreler. Pikselleştirmede "güç" blok boyutudur; çözünürlük
 * blok boyutunun tersi olduğundan çözünürlük de geometrik artar.
 */
export function geometricParams(method: Method, stage: number, seed: number, stages = 4): Params {
  const [a, b] = ranges[method],
    v = strengthSchedule(Math.max(a, b), Math.min(a, b), stages),
    value = method === "pixel" ? [...v].reverse()[stage] : v[stage],
    sigma = method === "blur" ? value : defaults.sigma;
  return {
    ...defaults,
    seed,
    sigma,
    kernel: 2 * Math.ceil(3 * sigma) + 1, // ±3σ yeterli; tek sayı
    threshold: method === "threshold" ? Math.round(value) : defaults.threshold,
    resolution: method === "pixel" ? Math.round(value) : defaults.resolution,
    noise: method === "noise" ? value : defaults.noise,
    salt: method === "noise",
  };
}

/** core/dip.ts reveal()'in geometrik takvimli karşılığı (aşama 4 = orijinal). */
export function revealGeometric(im: Raster, method: Method, stage: number, seed: number): Raster {
  if (stage >= 4) return { ...im, data: new Uint8ClampedArray(im.data) };
  return processors[method](im, geometricParams(method, Math.max(0, stage), seed));
}
