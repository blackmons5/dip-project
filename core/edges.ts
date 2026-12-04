/**
 * Canny kenar ipucu — Kim Bu Gölge? dip/hiding.py (auto_canny, edge_hint) karşılığı.
 *
 * Canny adımları:
 *   1. Gri seviye + 5×5 Gauss ile gürültü azaltma
 *   2. Sobel türevleri: Gx, Gy; büyüklük |Gx| + |Gy| (OpenCV varsayılanı, L1)
 *   3. Maksimum olmayanı bastırma: kenar, gradyan yönündeki iki komşusundan büyük olmalı
 *   4. Çift eşik + histerezis: güçlü kenarlar kesin, zayıflar yalnızca güçlüye bağlıysa
 * Eşikler görüntünün medyan parlaklığından otomatik seçilir: [(1−s)·m, (1+s)·m].
 */
import type { Raster } from "./dip";
import { blurChannel, dilate, gray, SILHOUETTE_COLOR, type Mask } from "./silhouette";

function median(values: ArrayLike<number>): number {
  const hist = new Uint32Array(256);
  for (let i = 0; i < values.length; i++) hist[values[i]]++;
  const half = values.length / 2;
  let seen = 0;
  for (let v = 0; v < 256; v++) {
    seen += hist[v];
    if (seen >= half) return v;
  }
  return 255;
}

/** Canny kenar haritası (255 = kenar). Eşikler verilmezse medyandan seçilir. */
export function canny(im: Raster, low?: number, high?: number, spread = 0.33): Mask {
  const { width: w, height: h } = im,
    g = gray(im),
    s = blurChannel(g, w, h, 5, 0);
  if (low === undefined || high === undefined) {
    const m = median(Uint8Array.from(s, (v) => Math.round(v)));
    low = Math.max(10, Math.floor((1 - spread) * m));
    high = Math.min(255, Math.max(low + 20, Math.floor((1 + spread) * m)));
  }
  const mag = new Float32Array(w * h),
    dir = new Uint8Array(w * h);
  const at = (x: number, y: number) =>
    s[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const gx =
          at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) -
          at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1),
        gy =
          at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) -
          at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1),
        p = y * w + x;
      mag[p] = Math.abs(gx) + Math.abs(gy);
      // Yönü 4 sınıfa yuvarla: 0°, 45°, 90°, 135°
      const angle = ((Math.atan2(gy, gx) * 180) / Math.PI + 180) % 180;
      dir[p] = angle < 22.5 || angle >= 157.5 ? 0 : angle < 67.5 ? 1 : angle < 112.5 ? 2 : 3;
    }
  const offsets = [
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
  ];
  const strong = new Uint8Array(w * h),
    out = new Uint8Array(w * h),
    stack = new Int32Array(w * h);
  let top = 0;
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x,
        m = mag[p];
      if (m <= low) continue;
      const [dx, dy] = offsets[dir[p]];
      if (m < mag[p + dy * w + dx] || m <= mag[p - dy * w - dx]) continue; // tepe değil
      strong[p] = m > high ? 2 : 1;
      if (strong[p] === 2) {
        out[p] = 255;
        stack[top++] = p;
      }
    }
  while (top) {
    const p = stack[--top],
      x = p % w,
      y = (p - x) / w;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const q = (y + dy) * w + (x + dx);
        if (q >= 0 && q < w * h && strong[q] === 1 && !out[q]) {
          out[q] = 255;
          stack[top++] = q;
        }
      }
  }
  return out;
}

/** İpucu görseli: nesnenin kenarları, koyu zemin üzerinde beyaz çizgiler. Maske verilirse yalnızca nesne. */
export function edgeHint(im: Raster, mask?: Mask | null): Raster {
  const { width, height } = im;
  let edges = canny(im);
  if (mask) edges = edges.map((v, i) => (mask[i] ? v : 0));
  edges = dilate(edges, width, height, [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ]); // projeksiyonda görünür kalınlık
  const data = new Uint8ClampedArray(width * height * 4);
  for (let p = 0; p < edges.length; p++) {
    const c = edges[p] ? [255, 255, 255] : SILHOUETTE_COLOR;
    data.set([c[0], c[1], c[2], 255], 4 * p);
  }
  return { width, height, data };
}
