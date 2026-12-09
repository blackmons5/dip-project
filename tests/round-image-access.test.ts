import assert from "node:assert/strict";
import test from "node:test";
import { act, fresh, snapshot } from "../core/game";
import { authorizeRoundImage, issueRoundImage } from "../server/round-image-access";

test("İlk görsel önceden yüklenir ve diğer aşamalar zamanında açılır", () => {
  const room = fresh("123456", "host", false);
  assert.equal(issueRoundImage(room, snapshot(room, "host", 1000), "host"), undefined);
  act(room, "guest", "join", 0, -1, "Oyuncu", 1000);
  act(room, "host", "next", 0, -1, "", 1000);
  const ticket = issueRoundImage(room, snapshot(room, "guest", 1000), "guest")!;
  const get = (stage: number, now: number, session = "guest") =>
    authorizeRoundImage(ticket.value, room.pin, 0, session, stage, now);

  assert.equal(get(0, 1000)?.asset, room.deck[0].asset);
  assert.equal(get(1, room.start + 1999), undefined);
  assert.equal(get(1, room.start + 2000)?.asset, room.deck[0].asset);
  assert.equal(get(4, room.start + 7999), undefined);
  assert.equal(get(0, 1000, "host"), undefined);
  assert.equal(get(0, 1000, ""), undefined);
  assert.equal(authorizeRoundImage(ticket.value, "999999", 0, "guest", 0, 1000), undefined);
  assert.equal(authorizeRoundImage(ticket.value, room.pin, 1, "guest", 0, 1000), undefined);
  assert.equal(authorizeRoundImage("invalid", room.pin, 0, "guest", 0, 1000), undefined);
  assert.equal(get(0, ticket.expiresAt), undefined);
});

test("Sonuç biletinde doğru görsel tur erken bitse de açılır", () => {
  const room = fresh("123456", "host", false);
  act(room, "guest", "join", 0, -1, "Oyuncu", 1000);
  act(room, "host", "next", 0, -1, "", 1000);
  const now = room.start + 100;
  act(room, "guest", "answer", 0, 0, "", now);
  const ticket = issueRoundImage(room, snapshot(room, "host", now), "host")!;
  assert.equal(
    authorizeRoundImage(ticket.value, room.pin, 0, "host", 4, now)?.asset,
    room.deck[0].asset,
  );
});
