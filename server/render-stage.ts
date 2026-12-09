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
  const foreground = sharp(Buffer.from(raster.data), {
    raw: { width: raster.width, height: raster.height, channels: 4 },
  });
  if (groups[q.category].kind !== "threshold")
    return foreground.webp({ quality: 82 }).toBuffer();

  // Process the Pokémon alone so the backdrop and logo stay intact at every stage.
  const sprite = await foreground
    .resize(310, 310, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer();
  return sharp("assets/pokemon-backdrop.png")
    .resize({ width: 840 })
    .composite([{ input: sprite, left: 95, top: 48 }])
    .webp({ quality: 82 })
    .toBuffer();
}
