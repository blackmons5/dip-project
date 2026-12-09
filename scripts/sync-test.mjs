import assert from "node:assert/strict";
const base = process.env.TEST_ORIGIN || "http://localhost:3000";
async function post(body, cookie = "") {
  const res = await fetch(base + "/api/game", {
    method: "POST",
    headers: { cookie, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return {
    code: res.status,
    body: await res.json(),
    cookie: res.headers.get("set-cookie")?.split(";")[0],
  };
}
const host = await post({ op: "create" });
assert.equal(host.code, 200);
const pin = host.body.pin,
  cmd = (op, extra = {}, cookie) =>
    post({ op, pin, round: 0, ...extra }, cookie);
const [a, b] = await Promise.all(
  ["Ada", "Bora"].map((name) => cmd("join", { name })),
);
assert.ok(a.cookie && b.cookie);
assert.equal((await cmd("next", {}, host.cookie)).code, 200);
const view = async (cookie) =>
  (await fetch(base + "/api/game?pin=" + pin, { headers: { cookie } })).json();
const [s, t] = await Promise.all([view(a.cookie), view(b.cookie)]);
assert.deepEqual(s.choices, t.choices);
assert.equal(s.start, t.start);
assert.equal(s.correct, null);
const image = base + "/api/image?pin=" + pin + "&round=0";
assert.equal((await fetch(image)).status, 403);
assert.ok(s.imageTicket?.value);
const firstFrame = image + "&stage=0&ticket=" + s.imageTicket.value;
assert.equal((await fetch(firstFrame, { headers: { cookie: b.cookie } })).status, 403);
assert.equal(
  (
    await fetch(firstFrame, { headers: { cookie: a.cookie } })
  ).headers.get("content-type"),
  "image/webp",
);
await new Promise((resolve) => setTimeout(resolve, Math.max(0, s.start - s.now)));
const responses = await Promise.all([
  cmd("answer", { choice: 0 }, a.cookie),
  cmd("answer", { choice: 0 }, a.cookie),
  cmd("answer", { choice: 1 }, b.cookie),
]);
assert.deepEqual(responses.map((x) => x.code).sort(), [200, 200, 400]);
const result = await view(host.cookie);
assert.equal(result.status, "result");
assert.ok(result.choices.includes(result.correct));
assert.equal(result.ranking.length, 2);
console.log(
  "İki oyuncu, ortak tur, görsel erişimi, eşzamanlı yanıt ve sonuç doğrulandı.",
);
