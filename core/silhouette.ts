/**
 * Siluet: nesneyi arka plandan ayırma ve siluet sahnesi.
 *
 * Kim Bu Gölge? projesindeki Python/OpenCV kodunun (dip/segmentation.py,
 * dip/hiding.py) bağımlılıksız TypeScript karşılığı. Bütün fonksiyonlar
 * core/dip.ts'teki Raster (RGBA, Uint8ClampedArray) türüyle çalışır ve girdiyi
 * değiştirmez.
 *
 * Maske biçimi: Uint8Array, uzunluk = width·height, 255 = nesne, 0 = arka plan.
 *
 *   alphaMask    şeffaf PNG: alfa > 127 olan pikseller nesnedir (Pokémon çizimleri)
 *   otsuMask     sade arka planlı görüntüler: Otsu eşiği + morfoloji + en büyük bileşen
 *   segment      alfa varsa alfa, yoksa Otsu; başarısızsa null
 *   silhouetteScene / revealWithSilhouette   oyunda gösterilecek kareler
 */
import { reveal, type Method, type Raster } from "./dip";

export type Mask = Uint8Array;
export type Rgb = readonly [number, number, number];
export type RayColors = { light: Rgb; dark: Rgb };

/** Bizim siluet sahnemizin renkleri: açık mavi ışınlar, koyu lacivert siluet. */
export const BLUE_RAYS: RayColors = { light: [140, 205, 255], dark: [70, 145, 235] };
/** Piksel Arena temasına uyan mor ışınlar (isteğe bağlı). */
export const ARENA_RAYS: RayColors = { light: [193, 163, 255], dark: [117, 87, 151] };
export const SILHOUETTE_COLOR: Rgb = [16, 20, 44];

const odd = (k: number) => {
  const v = Math.max(1, Math.floor(k));
  return v % 2 ? v : v + 1;
};

// ------------------------------------------------------------- gri seviye ve yumuşatma

/** Parlaklık Y = 0,299R + 0,587G + 0,114B (OpenCV RGB2GRAY ile aynı ağırlıklar). */
export function gray(im: Raster): Uint8Array {
  const out = new Uint8Array(im.width * im.height),
    d = im.data;
  for (let p = 0, i = 0; p < out.length; p++, i += 4)
    out[p] = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
  return out;
}

/** Tek kanallı görüntüye ayrılabilir Gauss filtresi (kenarda yansıtma). sigma ≤ 0 ise OpenCV kuralı. */
export function blurChannel(
  src: ArrayLike<number>,
  width: number,
  height: number,
  size: number,
  sigma = 0,
): Float32Array {
  const k = odd(size),
    r = k >> 1,
    s = sigma > 0 ? sigma : 0.3 * ((k - 1) * 0.5 - 1) + 0.8,
    w = Array.from({ length: k }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * s * s))),
    sum = w.reduce((a, b) => a + b, 0),
    kern = w.map((v) => v / sum),
    reflect = (x: number, n: number) => {
      if (n === 1) return 0;
      while (x < 0 || x >= n) x = x < 0 ? -x : 2 * n - 2 - x;
      return x;
    },
    tmp = new Float32Array(width * height),
    out = new Float32Array(width * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      let v = 0;
      for (let d = -r; d <= r; d++) v += kern[d + r] * src[y * width + reflect(x + d, width)];
      tmp[y * width + x] = v;
    }
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      let v = 0;
      for (let d = -r; d <= r; d++) v += kern[d + r] * tmp[reflect(y + d, height) * width + x];
      out[y * width + x] = v;
    }
  return out;
}

// ------------------------------------------------------------- Otsu

/** Otsu eşiği: histogramı iki sınıfa bölen ve sınıflar arası varyansı en büyük yapan t. */
export function otsuThreshold(values: ArrayLike<number>): number {
  const hist = new Float64Array(256);
  for (let i = 0; i < values.length; i++) hist[values[i]]++;
  const n = values.length;
  let total = 0;
  for (let t = 0; t < 256; t++) total += t * hist[t];
  let w0 = 0,
    sum0 = 0,
    best = 0,
    bestVar = -1;
  for (let t = 0; t < 256; t++) {
    w0 += hist[t];
    if (w0 === 0) continue;
    const w1 = n - w0;
    if (w1 === 0) break;
    sum0 += t * hist[t];
    const m0 = sum0 / w0,
      m1 = (total - sum0) / w1,
      between = w0 * w1 * (m0 - m1) ** 2;
    if (between > bestVar) {
      bestVar = between;
      best = t;
    }
  }
  return best;
}

// ------------------------------------------------------------- morfoloji

/** Eliptik yapı elemanı (k×k). Döndürür: [dx, dy] kaydırmaları. */
export function ellipse(size: number): [number, number][] {
  const k = odd(size),
    r = k >> 1,
    out: [number, number][] = [];
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++)
      if ((dx * dx) / ((r + 0.5) * (r + 0.5)) + (dy * dy) / ((r + 0.5) * (r + 0.5)) <= 1)
        out.push([dx, dy]);
  return out;
}

function morph(mask: Mask, width: number, height: number, se: [number, number][], dilate: boolean): Mask {
  const out = new Uint8Array(mask.length);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      let v = dilate ? 0 : 255;
      for (const [dx, dy] of se) {
        const xx = x + dx,
          yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= width || yy >= height) continue; // kenar etkilemez
        const m = mask[yy * width + xx];
        if (dilate ? m > v : m < v) v = m;
        if (dilate ? v === 255 : v === 0) break;
      }
      out[y * width + x] = v;
    }
  return out;
}

export const erode = (m: Mask, w: number, h: number, se = ellipse(5)) => morph(m, w, h, se, false);
export const dilate = (m: Mask, w: number, h: number, se = ellipse(5)) => morph(m, w, h, se, true);
/** Açma = aşındırma → genişletme: küçük beyaz gürültü noktalarını siler. */
export const open = (m: Mask, w: number, h: number, se = ellipse(5)) => dilate(erode(m, w, h, se), w, h, se);
/** Kapama = genişletme → aşındırma: küçük siyah delikleri ve çatlakları kapatır. */
export const close = (m: Mask, w: number, h: number, se = ellipse(5)) => erode(dilate(m, w, h, se), w, h, se);

// ------------------------------------------------------------- bileşenler ve delikler

/** 8-komşuluklu bağlantılı bileşen analizi: yalnızca alanı en büyük beyaz bölgeyi tutar. */
export function largestComponent(mask: Mask, width: number, height: number): Mask {
  const label = new Int32Array(mask.length),
    stack = new Int32Array(mask.length);
  let next = 0,
    bestLabel = 0,
    bestArea = 0;
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || label[start]) continue;
    next++;
    let top = 0,
      area = 0;
    stack[top++] = start;
    label[start] = next;
    while (top) {
      const p = stack[--top],
        x = p % width,
        y = (p - x) / width;
      area++;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx,
            yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= width || yy >= height) continue;
          const q = yy * width + xx;
          if (mask[q] && !label[q]) {
            label[q] = next;
            stack[top++] = q;
          }
        }
    }
    if (area > bestArea) {
      bestArea = area;
      bestLabel = next;
    }
  }
  const out = new Uint8Array(mask.length);
  if (bestLabel) for (let i = 0; i < out.length; i++) out[i] = label[i] === bestLabel ? 255 : 0;
  return out;
}

/** Delik doldurma: kenardan ulaşılamayan arka plan pikselleri (4-komşuluk) nesneye katılır. */
export function fillHoles(mask: Mask, width: number, height: number): Mask {
  const outside = new Uint8Array(mask.length),
    stack = new Int32Array(mask.length);
  let top = 0;
  const seed = (p: number) => {
    if (!mask[p] && !outside[p]) {
      outside[p] = 1;
      stack[top++] = p;
    }
  };
  for (let x = 0; x < width; x++) {
    seed(x);
    seed((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    seed(y * width);
    seed(y * width + width - 1);
  }
  while (top) {
    const p = stack[--top],
      x = p % width;
    if (x > 0) seed(p - 1);
    if (x < width - 1) seed(p + 1);
    if (p >= width) seed(p - width);
    if (p < (height - 1) * width) seed(p + width);
  }
  const out = new Uint8Array(mask.length);
  for (let i = 0; i < out.length; i++) out[i] = outside[i] ? 0 : 255;
  return out;
}

/** Ham ikili maskeyi siluete uygun hale getirir; ara adımları da döndürür. */
export function cleanMask(binary: Mask, width: number, height: number, morphSize = 5) {
  const se = ellipse(morphSize),
    opened = open(binary, width, height, se),
    closed = close(opened, width, height, se),
    largest = largestComponent(closed, width, height),
    mask = fillHoles(largest, width, height);
  return { mask, steps: { opened, closed, largest } };
}

// ------------------------------------------------------------- maskeler

/** Şeffaf PNG: alfa > 127 olan pikseller nesnedir. Görselde gerçek şeffaflık yoksa null. */
export function alphaMask(im: Raster): Mask | null {
  const out = new Uint8Array(im.width * im.height);
  let transparent = false;
  for (let p = 0, i = 3; p < out.length; p++, i += 4) {
    out[p] = im.data[i] > 127 ? 255 : 0;
    if (im.data[i] < 250) transparent = true;
  }
  return transparent ? out : null;
}

/**
 * Otsu eşikleme ile otomatik maske. Kenar piksellerinin çoğu beyaz çıkarsa
 * beyaz sınıf arka plan sayılır ve maske ters çevrilir.
 */
export function otsuMask(im: Raster, blurSize = 5, morphSize = 5) {
  const { width, height } = im,
    g = gray(im),
    smooth = Uint8Array.from(blurChannel(g, width, height, blurSize), (v) => Math.round(v)),
    threshold = otsuThreshold(smooth),
    binary = new Uint8Array(g.length);
  for (let i = 0; i < g.length; i++) binary[i] = smooth[i] > threshold ? 255 : 0;
  let border = 0,
    count = 0;
  for (let x = 0; x < width; x++) {
    border += binary[x] + binary[(height - 1) * width + x];
    count += 2;
  }
  for (let y = 0; y < height; y++) {
    border += binary[y * width] + binary[y * width + width - 1];
    count += 2;
  }
  if (border / count > 127) for (let i = 0; i < binary.length; i++) binary[i] = 255 - binary[i];
  const { mask, steps } = cleanMask(binary, width, height, morphSize);
  return { mask, threshold, steps: { gray: g, smooth, binary, ...steps, mask } };
}

/** Maskenin görüntüde kapladığı oran (0–1). */
export function coverage(mask: Mask | null): number {
  if (!mask) return 0;
  let n = 0;
  for (let i = 0; i < mask.length; i++) if (mask[i]) n++;
  return n / mask.length;
}

/**
 * Siluet maskesi: alfa kanalı varsa onu, yoksa Otsu'yu kullanır. Maske görüntünün
 * %1'inden küçük ya da %95'inden büyükse segmentasyon başarısız sayılır (null).
 */
export function segment(im: Raster, method: "auto" | "alpha" | "otsu" = "auto") {
  let mask: Mask | null = null,
    used: "alpha" | "otsu" | null = null;
  if (method !== "otsu") {
    mask = alphaMask(im);
    used = mask ? "alpha" : null;
  }
  if (!mask && method !== "alpha") {
    mask = otsuMask(im).mask;
    used = "otsu";
  }
  const cov = coverage(mask);
  return cov >= 0.01 && cov <= 0.95 ? { mask: mask!, method: used! } : null;
}

// ------------------------------------------------------------- siluet sahnesi

/** Işın patlaması arka planı: piksellerin merkeze göre kutupsal açısı dilimlenir, kenarlar kararır. */
export function rayBackground(width: number, height: number, colors = BLUE_RAYS, rays = 18): Raster {
  const data = new Uint8ClampedArray(width * height * 4),
    cx = width / 2,
    cy = height / 2;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const angle = Math.atan2(y - cy, x - cx),
        sector = Math.floor((angle + Math.PI) / ((2 * Math.PI) / rays)) % 2,
        c = sector === 0 ? colors.light : colors.dark,
        r = Math.hypot((x - cx) / width, (y - cy) / height),
        vignette = 1 - 0.45 * Math.min(1, r / 0.7),
        i = 4 * (y * width + x);
      data[i] = c[0] * vignette;
      data[i + 1] = c[1] * vignette;
      data[i + 2] = c[2] * vignette;
      data[i + 3] = 255;
    }
  return { width, height, data };
}

/**
 * Yumuşak maske (0–1). Alfa maskesinde görselin kendi alfa değeri kullanılır (kenar
 * yumuşaklığı korunur); diğerlerinde ikili maske Gauss ile hafifçe bulanıklaştırılır.
 */
export function softMask(im: Raster, mask: Mask, fromAlpha: boolean, radius = 1.5): Float32Array {
  if (fromAlpha) {
    const out = new Float32Array(mask.length);
    for (let p = 0; p < out.length; p++) out[p] = im.data[4 * p + 3] / 255;
    return out;
  }
  const size = odd(Math.ceil(radius * 6) + 1);
  return blurChannel(mask, im.width, im.height, size, radius).map((v) => v / 255);
}

/** Alfa harmanlama: çıktı = m · ön_plan + (1 − m) · arka_plan. Çıktı opaktır. */
export function composite(fg: Raster, bg: Raster, soft: Float32Array, color?: Rgb): Raster {
  const data = new Uint8ClampedArray(bg.data.length);
  for (let p = 0, i = 0; p < soft.length; p++, i += 4) {
    const m = soft[p];
    for (let c = 0; c < 3; c++) {
      const f = color ? color[c] : fg.data[i + c];
      data[i + c] = Math.round(m * f + (1 - m) * bg.data[i + c]);
    }
    data[i + 3] = 255;
  }
  return { width: bg.width, height: bg.height, data };
}

/** Siluet karesi: maskenin içi tek renge boyanır, ışınlı arka plana yerleştirilir. */
export function silhouetteScene(im: Raster, mask: Mask, fromAlpha: boolean, colors = BLUE_RAYS): Raster {
  const bg = rayBackground(im.width, im.height, colors);
  return composite(im, bg, softMask(im, mask, fromAlpha), SILHOUETTE_COLOR);
}

/**
 * Oyunun aşama görüntüsü, siluetli sürüm (core/dip.ts'teki reveal'in yerine geçebilir).
 *
 *   aşama 0     : siluet (yalnızca nesnenin gölgesi)
 *   aşama 1–3   : core/dip.ts reveal() ile bozulmuş nesne, ışınlı arka plan önünde
 *   aşama 4     : orijinal nesne, ışınlı arka plan önünde
 *
 * Maske bulunamazsa (ör. düz arka planı olmayan fotoğraf) doğrudan reveal() döner,
 * yani oyun hiçbir görselde bozulmaz.
 */
export function revealWithSilhouette(
  im: Raster,
  method: Method,
  stage: number,
  seed: number,
  options: { colors?: RayColors; segmentation?: "auto" | "alpha" | "otsu" } = {},
): Raster {
  const seg = segment(im, options.segmentation ?? "alpha");
  if (!seg) return reveal(im, method, stage, seed);
  const colors = options.colors ?? BLUE_RAYS,
    fromAlpha = seg.method === "alpha";
  if (stage <= 0) return silhouetteScene(im, seg.mask, fromAlpha, colors);
  const fg = reveal(im, method, Math.min(stage, 4), seed),
    bg = rayBackground(im.width, im.height, colors);
  return composite(fg, bg, softMask(im, seg.mask, fromAlpha));
}
