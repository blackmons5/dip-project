import { NextRequest } from "next/server";
import { renderStage } from "@/server/render-stage";
import { read } from "@/server/store";
import { snapshot, stageAt } from "@/core/game";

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
      stage = s.status === "result" ? 4 : stageAt(s.start, now, s.roundMs),
      key = q.asset + ":" + stage;
    let png = cache.get(key);
    if (!png) {
      png = await renderStage(q, stage);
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
