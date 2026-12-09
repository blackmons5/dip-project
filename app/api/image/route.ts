import { NextRequest } from "next/server";
import { readFile } from "node:fs/promises";
import { stageImageFilename } from "@/core/dataset";
import { renderStage } from "@/server/render-stage";
import { read } from "@/server/store";
import { snapshot, stageAt } from "@/core/game";

const images = new Map<string, Promise<Buffer>>();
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
    const q = r.deck[s.idx];
    const stage = s.status === "result" ? 4 : stageAt(s.start, now, s.roundMs);
    const filename = stageImageFilename(q, stage);
    let image = images.get(filename);
    if (!image) {
      image = readFile(`public/practice/${filename}`).catch((error: NodeJS.ErrnoException) => {
        if (error.code !== "ENOENT") throw error;
        return renderStage(q, stage);
      }).catch((error: unknown) => {
        images.delete(filename);
        throw error;
      });
      images.set(filename, image);
    }
    return new Response(new Uint8Array(await image), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response(null, { status: 403 });
  }
}
