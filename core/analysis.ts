/**
 * Teknik analiz — Kim Bu Gölge? dip/analysis.py karşılığı.
 *
 *   ssim            pencereli SSIM (Wang ve ark., 2004): 11×11, σ = 1,5 Gauss penceresi
 *   logSpectrum     2B Fourier genliğinin logaritması (merkez = düşük frekans)
 *   spectrumImage   spektrumun renkli görseli (laboratuvarda göstermek için)
 *   highFreqRatio   spektral enerjinin 0,1 devir/piksel üzerindeki payı
 *
 * core/metrics.ts'teki SSIM bütün görüntü için tek bir ortalama/varyans kullanır;
 * buradaki pencereli SSIM yerel yapıyı karşılaştırır ve insan algısına daha yakındır.
 */
import type { Raster } from "./dip";
import { blurChannel, gray } from "./silhouette";

/** Pencereli SSIM (0–1, 1 = aynı görüntü), gri seviyede. */
export function ssim(a: Raster, b: Raster): number {
  const { width: w, height: h } = a,
    x = Float32Array.from(gray(a)),
    y = Float32Array.from(gray(b)),
    win = (v: Float32Array) => blurChannel(v, w, h, 11, 1.5),
    c1 = (0.01 * 255) ** 2,
    c2 = (0.03 * 255) ** 2,
    mx = win(x),
    my = win(y),
    xx = win(x.map((v) => v * v)),
    yy = win(y.map((v) => v * v)),
    xy = win(x.map((v, i) => v * y[i]));
  let sum = 0;
  for (let i = 0; i < mx.length; i++) {
    const vx = xx[i] - mx[i] ** 2,
      vy = yy[i] - my[i] ** 2,
      cov = xy[i] - mx[i] * my[i];
    sum +=
      ((2 * mx[i] * my[i] + c1) * (2 * cov + c2)) /
      ((mx[i] ** 2 + my[i] ** 2 + c1) * (vx + vy + c2));
  }
  return sum / mx.length;
}

// ------------------------------------------------------------- Fourier

/** Yerinde radix-2 FFT (n 2'nin kuvveti). */
function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len,
      wr = Math.cos(ang),
      wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1,
        ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k,
          b = a + len / 2,
          tr = re[b] * cr - im[b] * ci,
          ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
        [cr, ci] = [cr * wr - ci * wi, cr * wi + ci * wr];
      }
    }
  }
}

/**
 * Gri görüntüyü N×N'ye (alan ortalamasıyla) yeniden örnekler ve 2B FFT gücünü döndürür
 * (fftshift uygulanmış: merkez = sıfır frekans). Frekanslar her eksende kendi boyuna göre
 * normalize edildiği için kareye örnekleme devir/piksel ölçüsünü korur.
 */
export function powerSpectrum(im: Raster, n = 256, removeMean = false) {
  const g = gray(im),
    { width: w, height: h } = im,
    re = new Float64Array(n * n),
    imag = new Float64Array(n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const x0 = Math.floor((x * w) / n),
        x1 = Math.max(x0 + 1, Math.floor(((x + 1) * w) / n)),
        y0 = Math.floor((y * h) / n),
        y1 = Math.max(y0 + 1, Math.floor(((y + 1) * h) / n));
      let s = 0;
      for (let yy = y0; yy < Math.min(y1, h); yy++)
        for (let xx = x0; xx < Math.min(x1, w); xx++) s += g[yy * w + xx];
      re[y * n + x] = s / ((Math.min(y1, h) - y0) * (Math.min(x1, w) - x0));
    }
  if (removeMean) {
    const mean = re.reduce((a, b) => a + b, 0) / re.length;
    for (let i = 0; i < re.length; i++) re[i] -= mean;
  }
  const rowRe = new Float64Array(n),
    rowIm = new Float64Array(n);
  for (let pass = 0; pass < 2; pass++)
    for (let a = 0; a < n; a++) {
      for (let b = 0; b < n; b++) {
        const i = pass ? b * n + a : a * n + b;
        rowRe[b] = re[i];
        rowIm[b] = imag[i];
      }
      fft(rowRe, rowIm);
      for (let b = 0; b < n; b++) {
        const i = pass ? b * n + a : a * n + b;
        re[i] = rowRe[b];
        imag[i] = rowIm[b];
      }
    }
  const power = new Float64Array(n * n),
    half = n >> 1;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x,
        j = ((y + half) % n) * n + ((x + half) % n); // fftshift
      power[j] = re[i] * re[i] + imag[i] * imag[i];
    }
  return { power, n };
}

/** log(1 + |F|) genlik spektrumu. */
export function logSpectrum(im: Raster, n = 256) {
  const { power } = powerSpectrum(im, n);
  return { values: power.map((p) => Math.log1p(Math.sqrt(p))), n };
}

const INFERNO: [number, number, number][] = [
  [0, 0, 4], [40, 11, 84], [101, 21, 110], [159, 42, 99],
  [212, 72, 66], [245, 125, 21], [250, 193, 39], [252, 255, 164],
];

/**
 * Spektrumun renkli görseli. vmax verilirse (ör. orijinalin en büyük değeri) bütün
 * spektrumlar aynı ölçekte çizilir ve birbirleriyle adil karşılaştırılabilir.
 */
export function spectrumImage(im: Raster, vmax?: number, n = 256): Raster {
  const { values } = logSpectrum(im, n),
    top = vmax ?? Math.max(...values),
    data = new Uint8ClampedArray(n * n * 4);
  for (let p = 0; p < values.length; p++) {
    const t = Math.min(1, values[p] / Math.max(top, 1e-6)) * (INFERNO.length - 1),
      k = Math.min(INFERNO.length - 2, Math.floor(t)),
      f = t - k;
    for (let c = 0; c < 3; c++)
      data[4 * p + c] = INFERNO[k][c] + f * (INFERNO[k + 1][c] - INFERNO[k][c]);
    data[4 * p + 3] = 255;
  }
  return { width: n, height: n, data };
}

/** Bir spektrumun en büyük değeri (spectrumImage'e ortak ölçek olarak verilir). */
export const spectrumMax = (im: Raster, n = 256) => Math.max(...logSpectrum(im, n).values);

/**
 * Yüksek frekans oranı (0–1): ortalama çıkarıldıktan sonra spektral enerjinin
 * cutoff (devir/piksel, en fazla 0,5) üzerindeki payı. Blur düşürür, gürültü yükseltir.
 */
export function highFreqRatio(im: Raster, cutoff = 0.1, n = 256): number {
  const { power } = powerSpectrum(im, n, true),
    half = n >> 1;
  let total = 0,
    high = 0;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const p = power[y * n + x],
        r = Math.hypot((x - half) / n, (y - half) / n);
      total += p;
      if (r > cutoff) high += p;
    }
  return total > 0 ? high / total : 0;
}
