"use client";
import { useLanguage } from "@/components/Language";
import { useEffect, useState, useCallback, useRef } from "react";
import { ROUND_MS, secondsLeft, stageAt, type snapshot } from "@/core/game";
import { enableGameAudio, playGameSound } from "@/core/game-audio";
import { createClient } from "@supabase/supabase-js";
import QRCode from "qrcode";
import Link from "next/link";
import type { RoundImageTicket } from "@/server/round-image-access";
type View = ReturnType<typeof snapshot> & { imageTicket?: RoundImageTicket };
export default function Room({ pin }: { pin: string }) {
  const { t } = useLanguage();
  const [s, set] = useState<View | null>(null),
    [err, error] = useState(""),
    [join, joining] = useState(false),
    [qr, setQR] = useState(""),
    [now, tick] = useState(Date.now()),
    [busy, setBusy] = useState(false);
  const offset = useRef(0),
    seq = useRef(0);
  const lastTick = useRef<{ round: string; seconds: number } | null>(null);
  const lastResult = useRef("");
  const accept = useCallback((v: View) => {
    offset.current = v.now - Date.now();
    tick(v.now);
    set((previous) => {
      const ticket = previous?.imageTicket;
      if (
        previous && ticket &&
        previous.pin === v.pin &&
        previous.idx === v.idx &&
        previous.start === v.start &&
        previous.status === v.status &&
        ticket.expiresAt > v.now + 5000
      ) return { ...v, imageTicket: ticket };
      return v;
    });
    joining(false);
    error("");
  }, []);
  const refresh = useCallback(async () => {
    const id = ++seq.current;
    try {
      const res = await fetch("/api/game?pin=" + pin, { cache: "no-store" }),
        v = await res.json();
      if (id !== seq.current) return;
      if (res.ok) accept(v);
      else {
        joining(true);
        if (!v.error.includes("yeniden katıl")) error(v.error);
      }
    } catch {
      error("Bağlantı kesildi. Yeniden deneniyor.");
    }
  }, [pin, accept]);
  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 1700),
      timer = setInterval(() => tick(Date.now() + offset.current), 200);
    let dispose = () => {};
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
      key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (url && key) {
      const client = createClient(url, key),
        ch = client
          .channel("game-" + pin)
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "game_ticks",
              filter: "pin=eq." + pin,
            },
            refresh,
          )
          .subscribe();
      dispose = () => {
        void client.removeChannel(ch);
      };
    }
    QRCode.toDataURL(location.href, { width: 216, margin: 2 }).then(setQR);
    return () => {
      clearInterval(id);
      clearInterval(timer);
      dispose();
      seq.current++;
    };
  }, [pin, refresh]);
  async function send(op: string, extra: Record<string, unknown> = {}) {
    void enableGameAudio();
    setBusy(true);
    try {
      const res = await fetch("/api/game", {
          method: "POST",
          body: JSON.stringify({ op, pin, round: s?.idx, ...extra }),
        }),
        v = await res.json();
      if (!res.ok) throw Error(v.error);
      seq.current++;
      accept(v);
      if (op === "answer" && v.status === "round") playGameSound("submitted");
    } catch (e) {
      error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const roundMs = s?.roundMs ?? ROUND_MS;
  const stage = s ? stageAt(s.start, now, roundMs) : 0;
  const sec = s ? secondsLeft(s.start, now, roundMs) : 0;
  const preparing = s !== null && now < s.start;
  const imageStage = s?.status === "result" ? 4 : stage;
  const imageTicket = s?.imageTicket?.value;
  const soundRound = s ? pin + ":" + s.idx : "";
  const status = s?.status;
  const answered = s?.me?.answer !== undefined;
  const earned = s?.me?.earned ?? 0;
  useEffect(() => {
    if (status === "round" && !preparing && !answered && sec > 0) {
      const previous = lastTick.current;
      if (previous?.round === soundRound && sec >= previous.seconds) return;
      lastTick.current = { round: soundRound, seconds: sec };
      playGameSound(sec % 2 === 0 ? "tick" : "tock");
    }
    if (status === "result" && lastResult.current !== soundRound) {
      lastResult.current = soundRound;
      playGameSound(answered ? (earned > 0 ? "correct" : "incorrect") : "reveal");
    }
  }, [answered, earned, preparing, sec, soundRound, status]);
  return (
    <main className="work">
      <Link href="/" className="back">
        {t("‹ Oyun salonu")}
      </Link>
      {err && <p role="alert">{t(err)}</p>}
      {!s ? (
        join ? (
          <form
            className="panel narrow"
            onSubmit={(e) => {
              e.preventDefault();
              send("join", { name: new FormData(e.currentTarget).get("name") });
            }}
          >
            <div className="eyebrow">
              {t("ODA")} {pin}
            </div>
            <h1>{t("Oyuna katıl")}</h1>
            <label>
              {t("Takma ad")}
              <input name="name" autoFocus maxLength={24} required />
            </label>
            <button className="primary" disabled={busy}>
              {t("Katıl")}
            </button>
          </form>
        ) : (
          <p>{t("Oda yükleniyor…")}</p>
        )
      ) : s.status === "lobby" ? (
        <section className="panel">
          <div className="eyebrow">{t("OYUN LOBİSİ")}</div>
          <h1>
            {t("Oyun PIN’i")} <em>{pin}</em>
          </h1>
          <div className="lobby">
            {qr && <img width="216" alt={t("Katılım QR kodu")} src={qr} />}
            <div>
              <h2>
                {t("Katılımcılar")} ({s.ranking.length})
              </h2>
              {s.ranking.map((p) => (
                <p key={p.name}>{p.name}</p>
              ))}
              {!s.ranking.length && (
                <p>{t("Katılımcılar PIN veya QR koduyla katılabilir.")}</p>
              )}
              {s.host ? (
                <button
                  disabled={!s.ranking.length || busy}
                  className="primary"
                  onClick={() => send("next")}
                >
                  {t("Oyunu başlat")}
                </button>
              ) : (
                <p>{t("Oyun sahibinin başlatması bekleniyor.")}</p>
              )}
            </div>
          </div>
        </section>
      ) : s.status === "final" ? (
        <section className="panel">
          <div className="eyebrow">
            {s.total} / {s.total} {t("TUR TAMAMLANDI")}
          </div>
          <h1>{t("Final podyumu")}</h1>
          <div className="podium">
            {s.ranking.slice(0, 3).map((p, i) => (
              <div key={p.name}>
                <strong>
                  {["🥇", "🥈", "🥉"][i]} {p.name}
                </strong>
                <p>
                  {p.score} {t("puan")}
                </p>
              </div>
            ))}
          </div>
          <Ranking list={s.ranking} />
          <Link className="primary" href="/">
            {t("Oyun salonuna dön")}
          </Link>
        </section>
      ) : (
        <section className="panel round">
          <div className="spread">
            <span className="eyebrow">
              {t("SORU")} {s.idx + 1} / {s.total}
            </span>
            <b>{s.me ? s.me.score + " " + t("puan") : t("Oyun sahibi")}</b>
          </div>
          <h1>
            {t(s.category)} <em>· {t(s.method)}</em>
          </h1>
          <RoomStageImage
            key={soundRound}
            src={`/api/image?pin=${pin}&round=${s.idx}&stage=${imageStage}${imageTicket ? `&ticket=${imageTicket}` : ""}`}
            alt={t("Gizemli görsel")}
            preparing={preparing}
            label={s.status === "result"
              ? t("Orijinal görsel")
              : `${t("Aşama")} ${stage + 1} / 5`}
          />
          {s.status === "round" ? (
            <>
              <div className="spread">
                <b>
                  {preparing
                    ? t("Tur başlamak üzere…")
                    : s.me?.answer !== undefined
                    ? t("Yanıtın kaydedildi")
                    : t("Görselde kim var?")}
                </b>
                <b>
                  {sec} {t("sn")}
                </b>
              </div>
              <progress max={roundMs / 1000} value={sec} />
              <div className="answers">
                {s.choices.map((c, i) => (
                  <button
                    disabled={
                      busy || preparing || !s.me || s.me.answer !== undefined || sec === 0
                    }
                    key={c}
                    onClick={() => send("answer", { choice: i })}
                  >
                    {["▲", "◆", "●", "■"][i]}　{c}
                    {s.me?.answer === i ? " ✓" : ""}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <h2>
                {t("Doğru cevap ·")} {s.correct}
              </h2>
              {s.me && (
                <p>
                  {t("Bu tur")} +{s.me.earned || 0} {t("puan")}
                </p>
              )}
              <Ranking list={s.ranking} />
              {s.host ? (
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => send("next")}
                >
                  {s.idx + 1 === s.total
                    ? t("Podyumu göster")
                    : t("Sonraki soru")}
                </button>
              ) : (
                <p>{t("Oyun sahibinin ilerletmesi bekleniyor.")}</p>
              )}
            </>
          )}
        </section>
      )}
    </main>
  );
}
function RoomStageImage({ src, alt, label, preparing }: {
  src: string;
  alt: string;
  label: string;
  preparing: boolean;
}) {
  const [loaded, setLoaded] = useState<{ src: string; label: string } | null>(null);
  const sources = loaded && loaded.src !== src ? [loaded.src, src] : [src];

  return (
    <div className="stagebox room-stagebox" aria-hidden={preparing}>
      {sources.map((source) => {
        const pending = preparing || (loaded !== null && loaded.src !== source);
        return (
          <img
            key={source}
            src={source}
            alt={pending ? "" : alt}
            className={pending ? "stage-pending" : undefined}
            fetchPriority="high"
            onLoad={() => {
              if (source === src) setLoaded({ src, label });
            }}
          />
        );
      })}
      {!preparing && <div className="stage-tag">{loaded?.label ?? label}</div>}
    </div>
  );
}
function Ranking({ list }: { list: View["ranking"] }) {
  const { t } = useLanguage();
  return (
    <div className="ranking">
      <h3>{t("Puan tablosu")}</h3>
      {list.map((p, i) => (
        <div className="spread" key={p.name}>
          <span>
            {i + 1}. {p.name}
          </span>
          <b>{p.score}</b>
        </div>
      ))}
    </div>
  );
}
