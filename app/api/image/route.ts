import { NextRequest } from "next/server";
import sharp from "sharp";
import { read } from "@/server/store";
import { snapshot, stageAt } from "@/core/game";
import { groups } from "@/core/dataset";
import { reveal } from "@/core/dip";
const cache = new Map<string, Buffer>();
export async function GET(req: NextRequest) {
  try {
    const pin = req.nextUrl.searchParams.get("pin") || "",
      { body: r } = await read(pin),
      now = Date.now(),
      s = snapshot(r, req.cookies.get("room_" + pin)?.value || "", now);
    if (
      !["round", "result"].includes(s.status) ||
      Number(req.nextUrl.searchParams.get("round")) !== s.idx
    )
      return new Response(null, { status: 403 });
    const q = r.deck[s.idx],
      stage = s.status === "result" ? 4 : stageAt(r.start, now),
      key = q.asset + ":" + stage;
    let png = cache.get(key);
    if (!png) {
      const { data, info } = await sharp(q.asset)
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      const out = reveal(
        {
          width: info.width,
          height: info.height,
          data: new Uint8ClampedArray(data),
        },
        groups[q.category].kind,
        stage,
        q.index + 47,
      );
      png = await sharp(Buffer.from(out.data), {
        raw: { width: info.width, height: info.height, channels: 4 },
      })
        .png()
        .toBuffer();
      cache.set(key, png);
    }
    return new Response(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response(null, { status: 403 });
  }
}
