import { createClient } from "@supabase/supabase-js";
import { groups } from "@/core/dataset";
import type { Room } from "@/core/game";
type Row = { body: Room; rev: number };
const root = globalThis as typeof globalThis & { rooms?: Map<string, Row> };
const local = (root.rooms ??= new Map<string, Row>());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const db =
  url && key
    ? createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;
function check() {
  if (!db && process.env.VERCEL)
    throw Error("Sunucuda Supabase bağlantısı yapılandırılmalı.");
}
function checkRoom(row: Row) {
  if (row.body.deck.some(({ category }) => !groups[category]))
    throw Error("Bu oda eski oyun sürümünde oluşturuldu. Yeni bir oda kur.");
  return row;
}
export async function insert(body: Room) {
  check();
  if (!db) {
    if (local.has(body.pin)) return false;
    local.set(body.pin, { body, rev: 0 });
    return true;
  }
  const { error } = await db.from("game_rooms").insert({ pin: body.pin, body });
  if (error?.code === "23505") return false;
  if (error) throw Error("Oyun deposuna erişilemedi.");
  return true;
}
export async function read(pin: string): Promise<Row> {
  check();
  if (!db) {
    const r = local.get(pin);
    if (r) return checkRoom(structuredClone(r));
  } else {
    const { data, error } = await db
      .from("game_rooms")
      .select("body,rev")
      .eq("pin", pin)
      .maybeSingle();
    if (error) throw Error("Oyun deposuna erişilemedi.");
    if (data) return checkRoom(data as Row);
  }
  throw Error("Bu PIN ile bir oyun bulunamadı.");
}
export async function mutate(pin: string, change: (r: Room) => void) {
  for (let i = 0; i < 12; i++) {
    const { body, rev } = await read(pin);
    change(body);
    if (!db) {
      if (local.get(pin)?.rev !== rev) continue;
      local.set(pin, { body, rev: rev + 1 });
      return body;
    }
    const { data, error } = await db
      .from("game_rooms")
      .update({ body, rev: rev + 1 })
      .eq("pin", pin)
      .eq("rev", rev)
      .select("rev");
    if (error) throw Error("Oyun kaydedilemedi.");
    if (data?.length) return body;
  }
  throw Error("Oturum meşgul. Yeniden dene.");
}
