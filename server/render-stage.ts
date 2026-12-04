import sharp from "sharp";
import { groups, type questions } from "../core/dataset";
import { reveal } from "../core/dip";

export async function renderStage(
  q: (typeof questions)[number],
  stage: number,
) {
  const { data, info } = await sharp(q.asset)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const raster = reveal(
    {
      width: info.width,
      height: info.height,
      data: new Uint8ClampedArray(data),
    },
    groups[q.category].kind,
    stage,
    q.index + 47,
  );
  return sharp(Buffer.from(raster.data), {
    raw: { width: raster.width, height: raster.height, channels: 4 },
  })
    .png()
    .toBuffer();
}
