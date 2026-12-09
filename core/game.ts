import { deck, groups, validateCategoryCounts } from "./dataset";
export const ROUND_MS = 30000;
export const LOBBY_ROUND_MS = 10000;
const LOBBY_PREVIEW_MS = 2500;
export const stageAt = (start: number, now: number, roundMs = ROUND_MS) =>
  Math.min(4, Math.max(0, Math.floor((now - start) / (roundMs / 5))));
export const secondsLeft = (start: number, now: number, roundMs = ROUND_MS) =>
  Math.ceil(Math.max(0, Math.min(roundMs, start + roundMs - now)) / 1000);
export const points = (stage: number) => 1000 - 200 * stage;
export type Player = {
  name: string;
  score: number;
  answer?: number;
  earned?: number;
};
export type Room = {
  pin: string;
  host: string;
  solo: boolean;
  status: "lobby" | "round" | "result" | "final";
  idx: number;
  start: number;
  roundMs?: number;
  scoreByTime?: boolean;
  players: Record<string, Player>;
  deck: ReturnType<typeof deck>;
};
export function fresh(pin: string, host: string, solo: boolean, categoryCounts?: unknown): Room {
  return {
    pin,
    host,
    solo,
    status: solo ? "round" : "lobby",
    idx: 0,
    start: Date.now(),
    roundMs: solo ? ROUND_MS : LOBBY_ROUND_MS,
    scoreByTime: !solo,
    players: solo ? { [host]: { name: "Sen", score: 0 } } : {},
    deck: deck(solo ? undefined : validateCategoryCounts(categoryCounts)),
  };
}
export function phase(r: Room, now: number) {
  return r.status === "round" && now >= r.start + (r.roundMs ?? ROUND_MS)
    ? "result"
    : r.status;
}
export function act(
  r: Room,
  token: string,
  op: string,
  round: number,
  choice: number,
  name: string,
  now: number,
) {
  const state = phase(r, now),
    p = r.players[token];
  if (op === "join") {
    if (
      state !== "lobby" ||
      !name ||
      name.length > 24 ||
      Object.keys(r.players).length >= 100
    )
      throw Error("Lobi katılıma kapalı veya takma ad geçersiz.");
    if (
      Object.values(r.players).some(
        (x) => x.name.toLocaleLowerCase("tr") === name.toLocaleLowerCase("tr"),
      )
    )
      throw Error("Bu takma ad kullanılıyor.");
    r.players[token] = { name, score: 0 };
    return;
  }
  if (round !== r.idx) throw Error("Tur değişti.");
  if (op === "answer") {
    if (
      state !== "round" ||
      now < r.start ||
      !p ||
      p.answer !== undefined ||
      !Number.isInteger(choice) ||
      choice < 0 ||
      choice > 3
    )
      throw Error("Yanıt kabul edilmedi.");
    const q = r.deck[r.idx];
    p.answer = choice;
    p.earned = 0;
    if (q.choices[choice] === q.name) {
      p.earned = r.scoreByTime
        ? secondsLeft(r.start, now, r.roundMs) * 10
        : points(stageAt(r.start, now, r.roundMs));
    }
    p.score += p.earned;
    if (Object.values(r.players).every((x) => x.answer !== undefined))
      r.status = "result";
    return;
  }
  if (
    token !== r.host ||
    op !== "next" ||
    !["result", "lobby"].includes(state) ||
    !Object.keys(r.players).length
  )
    throw Error("Oyun ilerletilemiyor.");
  if (state === "result" && r.idx + 1 === r.deck.length) {
    r.status = "final";
    return;
  }
  if (state === "result") r.idx++;
  r.start = now + (r.solo ? 0 : LOBBY_PREVIEW_MS);
  r.status = "round";
  Object.values(r.players).forEach((x) => {
    delete x.answer;
    delete x.earned;
  });
}
export function snapshot(r: Room, token: string, now: number) {
  if (token !== r.host && !r.players[token])
    throw Error("Oturuma yeniden katıl.");
  const status = phase(r, now),
    q = r.deck[r.idx],
    p = r.players[token],
    g = groups[q.category];
  return {
    pin: r.pin,
    host: token === r.host,
    solo: r.solo,
    status,
    idx: r.idx,
    total: r.deck.length,
    start: r.start,
    roundMs: r.roundMs ?? ROUND_MS,
    now,
    category: g.title,
    method: g.method,
    choices: status === "round" || status === "result" ? q.choices : [],
    correct: status === "result" ? q.name : null,
    me: p ? { ...p } : null,
    ranking: Object.values(r.players)
      .map(({ name, score }) => ({ name, score }))
      .sort((a, b) => b.score - a.score),
  };
}
