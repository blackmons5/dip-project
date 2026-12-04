export type Raster = { width: number; height: number; data: Uint8ClampedArray };
export type Method = "blur" | "threshold" | "pixel" | "noise";
export type Params = {
  sigma: number;
  kernel: number;
  threshold: number;
  resolution: number;
  noise: number;
  salt: boolean;
  seed: number;
};
export const defaults: Params = {
  sigma: 5,
  kernel: 21,
  threshold: 128,
  resolution: 16,
  noise: 45,
  salt: false,
  seed: 742,
};
const clone = (im: Raster): Raster => ({
  ...im,
  data: new Uint8ClampedArray(im.data),
});
const clamp = (x: number, max: number) => Math.min(max, Math.max(0, x));
export function gaussian(im: Raster, p: Params) {
  const r = Math.floor(p.kernel / 2),
    w = Array.from({ length: r * 2 + 1 }, (_, i) =>
      Math.exp(-((i - r) ** 2) / (2 * p.sigma ** 2)),
    ),
    sum = w.reduce((a, b) => a + b, 0);
  const tmp = new Float32Array(im.data.length),
    out = clone(im);
  for (let pass = 0; pass < 2; pass++)
    for (let y = 0; y < im.height; y++)
      for (let x = 0; x < im.width; x++)
        for (let c = 0; c < 3; c++) {
          let v = 0;
          for (let d = -r; d <= r; d++) {
            const i =
              4 *
                (pass
                  ? clamp(y + d, im.height - 1) * im.width + x
                  : y * im.width + clamp(x + d, im.width - 1)) +
              c;
            v += w[d + r] * (pass ? tmp[i] : im.data[i]);
          }
          (pass ? out.data : tmp)[4 * (y * im.width + x) + c] = v / sum;
        }
  return out;
}
export function threshold(im: Raster, p: Params) {
  const out = clone(im);
  for (let i = 0; i < out.data.length; i += 4) {
    const d = im.data,
      v =
        0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] > p.threshold
          ? 255
          : 0;
    out.data.fill(v, i, i + 3);
  }
  return out;
}
export function pixelate(im: Raster, p: Params) {
  const out = clone(im),
    scale = Math.min(1, p.resolution / Math.max(im.width, im.height)),
    w = Math.max(1, Math.round(im.width * scale)),
    h = Math.max(1, Math.round(im.height * scale)),
    small = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const l = (x * im.width) / w,
        r = ((x + 1) * im.width) / w,
        t = (y * im.height) / h,
        b = ((y + 1) * im.height) / h,
        s = [0, 0, 0, 0];
      for (let j = Math.floor(t); j < Math.ceil(b); j++)
        for (let i = Math.floor(l); i < Math.ceil(r); i++) {
          const weight =
            (Math.min(r, i + 1) - Math.max(l, i)) *
            (Math.min(b, j + 1) - Math.max(t, j));
          for (let c = 0; c < 4; c++)
            s[c] += im.data[(j * im.width + i) * 4 + c] * weight;
        }
      small.set(
        s.map((v) => v / ((r - l) * (b - t))),
        (y * w + x) * 4,
      );
    }
  for (let y = 0; y < im.height; y++)
    for (let x = 0; x < im.width; x++) {
      const i =
        (Math.floor((y * h) / im.height) * w + Math.floor((x * w) / im.width)) *
        4;
      out.data.set(small.subarray(i, i + 4), (y * im.width + x) * 4);
    }
  return out;
}
export function noise(im: Raster, p: Params) {
  const out = clone(im);
  let seed = p.seed;
  const rand = () =>
    ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) + 1) / 4294967297;
  for (let i = 0; i < out.data.length; i += 4) {
    const u = rand(),
      v = rand();
    if (p.salt) {
      if (u < p.noise / 255) out.data.fill(v < 0.5 ? 0 : 255, i, i + 3);
    } else {
      const n =
        p.noise * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
      for (let c = 0; c < 3; c++) out.data[i + c] += n;
    }
  }
  return out;
}
export const processors = { blur: gaussian, threshold, pixel: pixelate, noise };
export function reveal(
  im: Raster,
  method: Method,
  stage: number,
  seed: number,
) {
  const params = revealParams(stage, seed);
  return params ? processors[method](im, params) : clone(im);
}

export function revealParams(stage: number, seed: number): Params | null {
  if (stage >= 4) return null;
  return {
    ...defaults,
    sigma: [14, 9, 5, 2][stage],
    kernel: [43, 29, 17, 9][stage],
    threshold: [255, 180, 115, 65][stage],
    resolution: [5, 10, 18, 32][stage],
    salt: true,
    noise: 255 * [0.97, 0.84, 0.6, 0.3][stage],
    seed,
  };
}
