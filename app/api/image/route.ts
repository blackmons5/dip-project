import { NextRequest } from "next/server";
import { readFile } from "node:fs/promises";
import { stageImageFilename, type questions } from "@/core/dataset";
import { renderStage } from "@/server/render-stage";
import { authorizeRoundImage } from "@/server/round-image-access";
import { read } from "@/server/store";
import { snapshot, stageAt } from "@/core/game";

const images = new Map<string, Promise<Buffer>>();
export async function GET(req: NextRequest) {
  try {
    const params = req.nextUrl.searchParams;
    const pin = params.get("pin") ?? "";
    const round = Number(params.get("round"));
    const session = req.cookies.get("room_" + pin)?.value ?? "";
    const ticket = params.get("ticket");
    let q: (typeof questions)[number] | undefined;
    let stage: number;

    if (ticket !== null) {
      stage = Number(params.get("stage") ?? Number.NaN);
      q = authorizeRoundImage(ticket, pin, round, session, stage, Date.now());
    } else {
      // Clients already open during a deployment can finish using the existing URL.
      const { body: room } = await read(pin);
      const view = snapshot(room, session, Date.now());
      if (round !== view.idx || (view.status !== "round" && view.status !== "result"))
        return new Response(null, { status: 403 });
      q = room.deck[view.idx];
      stage = view.status === "result" ? 4 : stageAt(view.start, view.now, view.roundMs);
    }
    if (!q) return new Response(null, { status: 403 });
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
