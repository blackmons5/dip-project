import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { questions } from "../core/dataset";
import { stageAt, type Room, type snapshot } from "../core/game";

const lifetimeMs = 60_000;
const ivLength = 12;
const tagLength = 16;
const algorithm = "aes-256-gcm";
const assets = new Map(questions.map((question) => [question.asset, question]));
const root = globalThis as typeof globalThis & { roundImageKey?: Buffer };
const secret = process.env.GAME_MEDIA_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
const key = secret
  ? createHash("sha256").update("piksel-arena:round-image:v1\0").update(secret).digest()
  : (root.roundImageKey ??= randomBytes(32));

type RoomView = ReturnType<typeof snapshot>;
type Claims = {
  asset: string;
  start: number;
  roundMs: number;
  revealed: boolean;
  expiresAt: number;
};

export type RoundImageTicket = { value: string; expiresAt: number };

const binding = (pin: string, round: number, session: string) =>
  Buffer.from(JSON.stringify([pin, round, session]));

export function issueRoundImage(room: Room, view: RoomView, session: string) {
  if (view.status !== "round" && view.status !== "result") return undefined;
  const expiresAt = view.now + lifetimeMs;
  const claims: Claims = {
    asset: room.deck[view.idx].asset,
    start: view.start,
    roundMs: view.roundMs,
    revealed: view.status === "result",
    expiresAt,
  };
  const iv = randomBytes(ivLength);
  const cipher = createCipheriv(algorithm, key, iv, { authTagLength: tagLength });
  cipher.setAAD(binding(view.pin, view.idx, session));
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(claims)), cipher.final()]);
  return {
    value: Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url"),
    expiresAt,
  } satisfies RoundImageTicket;
}

export function authorizeRoundImage(
  ticket: string,
  pin: string,
  round: number,
  session: string,
  stage: number,
  now: number,
) {
  if (!session || ticket.length > 384 || !Number.isInteger(stage) || stage < 0 || stage > 4)
    return undefined;

  try {
    const bytes = Buffer.from(ticket, "base64url");
    const tagEnd = ivLength + tagLength;
    if (bytes.length <= tagEnd || bytes.toString("base64url") !== ticket) return undefined;
    const decipher = createDecipheriv(algorithm, key, bytes.subarray(0, ivLength), {
      authTagLength: tagLength,
    });
    decipher.setAAD(binding(pin, round, session));
    decipher.setAuthTag(bytes.subarray(ivLength, tagEnd));
    const payload = Buffer.concat([decipher.update(bytes.subarray(tagEnd)), decipher.final()]);
    const claims: Claims = JSON.parse(payload.toString("utf8"));
    if (now >= claims.expiresAt) return undefined;
    if (!claims.revealed && stage > stageAt(claims.start, now, claims.roundMs))
      return undefined;
    return assets.get(claims.asset);
  } catch {
    return undefined;
  }
}
