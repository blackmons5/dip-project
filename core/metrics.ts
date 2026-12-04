import type { Raster } from "./dip";
export function metrics(a: Raster, b: Raster) {
  let e = 0,
    x = 0,
    y = 0,
    xx = 0,
    yy = 0,
    xy = 0,
    n = 0;
  const hist = [Array<number>(32).fill(0), Array<number>(32).fill(0)];
  for (let i = 0; i < a.data.length; i += 4) {
    if (!a.data[i + 3]) continue;
    n++;
    const lum = (d: Uint8ClampedArray) =>
        0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2],
      u = lum(a.data),
      v = lum(b.data);
    hist[0][Math.min(31, u >> 3)]++;
    hist[1][Math.min(31, v >> 3)]++;
    x += u;
    y += v;
    xx += u * u;
    yy += v * v;
    xy += u * v;
    for (let c = 0; c < 3; c++) e += (a.data[i + c] - b.data[i + c]) ** 2;
  }
  n = Math.max(1, n);
  x /= n;
  y /= n;
  const mse = e / (3 * n),
    c1 = 6.5025,
    c2 = 58.5225;
  return {
    hist,
    mse,
    psnr: mse ? 10 * Math.log10(65025 / mse) : Infinity,
    ssim:
      ((2 * x * y + c1) * (2 * (xy / n - x * y) + c2)) /
      ((x * x + y * y + c1) * (xx / n - x * x + yy / n - y * y + c2)),
  };
}
