import { NextRequest, NextResponse } from "next/server";
import { randomInt, randomUUID } from "node:crypto";
import { act, fresh, snapshot, type Room } from "@/core/game";
import { issueRoundImage } from "@/server/round-image-access";
import { insert, read, mutate } from "@/server/store";
const options = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: !!process.env.VERCEL,
  path: "/",
  maxAge: 86400,
};
const fail = (e: unknown) =>
  NextResponse.json(
    { error: e instanceof Error ? e.message : "İstek işlenemedi." },
    { status: 400 },
  );
function roomResponse(room: Room, token: string) {
  const view = snapshot(room, token, Date.now());
  return NextResponse.json(
    { ...view, imageTicket: issueRoundImage(room, view, token) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function GET(req: NextRequest) {
  try {
    const pin = req.nextUrl.searchParams.get("pin") || "",
      row = await read(pin);
    return roomResponse(row.body, req.cookies.get("room_" + pin)?.value || "");
  } catch (e) {
    return fail(e);
  }
}
export async function POST(req: NextRequest) {
  const receivedAt = Date.now();
  try {
    const b = await req.json();
    let pin = String(b.pin || ""),
      token = req.cookies.get("room_" + pin)?.value || "",
      room;
    if (b.op === "create") {
      token = randomUUID();
      do {
        pin = String(randomInt(100000, 1000000));
        room = fresh(pin, token, b.solo === true, b.categoryCounts);
      } while (!(await insert(room)));
    } else {
      if (b.op === "join") token = randomUUID();
      room = await mutate(pin, (r) =>
        act(
          r,
          token,
          b.op,
          b.round,
          b.choice,
          String(b.name || "").trim(),
          b.op === "answer" ? receivedAt : Date.now(),
        ),
      );
    }
    const res = roomResponse(room, token);
    if (["create", "join"].includes(b.op))
      res.cookies.set("room_" + pin, token, options);
    return res;
  } catch (e) {
    return fail(e);
  }
}
