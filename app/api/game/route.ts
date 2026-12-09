import { NextRequest, NextResponse } from "next/server";
import { randomInt, randomUUID } from "node:crypto";
import { act, fresh, snapshot } from "@/core/game";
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
export async function GET(req: NextRequest) {
  try {
    const pin = req.nextUrl.searchParams.get("pin") || "",
      row = await read(pin);
    return NextResponse.json(
      snapshot(
        row.body,
        req.cookies.get("room_" + pin)?.value || "",
        Date.now(),
      ),
      { headers: { "Cache-Control": "no-store" } },
    );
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
    const res = NextResponse.json(snapshot(room, token, Date.now()));
    if (["create", "join"].includes(b.op))
      res.cookies.set("room_" + pin, token, options);
    return res;
  } catch (e) {
    return fail(e);
  }
}
