"use client";
import { useEffect, useState, useCallback, useRef } from "react";
import type { snapshot } from "@/core/game";
import { createClient } from "@supabase/supabase-js";
import QRCode from "qrcode";
import Link from "next/link";
type View = ReturnType<typeof snapshot>;
export default function Room({ pin }: { pin: string }) {
  const [s, set] = useState<View | null>(null),
    [err, error] = useState(""),
    [join, joining] = useState(false),
    [qr, setQR] = useState(""),
    [now, tick] = useState(Date.now()),
    [busy, setBusy] = useState(false);
  const offset = useRef(0),
    seq = useRef(0);
  const accept = useCallback((v: View) => {
    offset.current = v.now - Date.now();
    tick(v.now);
    set(v);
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
    } catch (e) {
      error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const stage = s
      ? Math.min(4, Math.max(0, Math.floor((now - s.start) / 6000)))
      : 0,
    sec = s ? Math.max(0, Math.ceil((s.start + 30000 - now) / 1000)) : 0;
  return (
    <main className="work">
      <Link href="/" className="back">
        ‹ Oyun salonu
      </Link>
      {err && <p role="alert">{err}</p>}
      {!s ? (
        join ? (
          <form
            className="panel narrow"
            onSubmit={(e) => {
              e.preventDefault();
              send("join", { name: new FormData(e.currentTarget).get("name") });
            }}
          >
            <div className="eyebrow">ODA {pin}</div>
            <h1>Oyuna katıl</h1>
            <label>
              Takma ad
              <input name="name" autoFocus maxLength={24} required />
            </label>
            <button className="primary" disabled={busy}>
              Katıl
            </button>
          </form>
        ) : (
          <p>Oda yükleniyor…</p>
        )
      ) : s.status === "lobby" ? (
        <section className="panel">
          <div className="eyebrow">OYUN LOBİSİ</div>
          <h1>
            Oyun PIN’i <em>{pin}</em>
          </h1>
          <div className="lobby">
            {qr && <img width="216" alt="Katılım QR kodu" src={qr} />}
            <div>
              <h2>Katılımcılar ({s.ranking.length})</h2>
              {s.ranking.map((p) => (
                <p key={p.name}>{p.name}</p>
              ))}
              {!s.ranking.length && (
                <p>Katılımcılar PIN veya QR koduyla katılabilir.</p>
              )}
              {s.host ? (
                <button
                  disabled={!s.ranking.length || busy}
                  className="primary"
                  onClick={() => send("next")}
                >
                  Oyunu başlat
                </button>
              ) : (
                <p>Oyun sahibinin başlatması bekleniyor.</p>
              )}
            </div>
          </div>
        </section>
      ) : s.status === "final" ? (
        <section className="panel">
          <div className="eyebrow">{s.total} / {s.total} TUR TAMAMLANDI</div>
          <h1>Final podyumu</h1>
          <div className="podium">
            {s.ranking.slice(0, 3).map((p, i) => (
              <div key={p.name}>
                <strong>
                  {["🥇", "🥈", "🥉"][i]} {p.name}
                </strong>
                <p>{p.score} puan</p>
              </div>
            ))}
          </div>
          <Ranking list={s.ranking} />
          <Link className="primary" href="/">
            Oyun salonuna dön
          </Link>
        </section>
      ) : (
        <section className="panel round">
          <div className="spread">
            <span className="eyebrow">SORU {s.idx + 1} / {s.total}</span>
            <b>{s.me ? s.me.score + " puan" : "Oyun sahibi"}</b>
          </div>
          <h1>
            {s.category} <em>· {s.method}</em>
          </h1>
          <div className="stagebox">
            <img
              alt="Gizemli görsel"
              src={
                "/api/image?pin=" +
                pin +
                "&round=" +
                s.idx +
                "&stage=" +
                (s.status === "result" ? "son" : stage)
              }
            />
            <div className="stage-tag">
              {s.status === "result"
                ? "Orijinal görsel"
                : "Aşama " + (stage + 1) + " / 5"}
            </div>
          </div>
          {s.status === "round" ? (
            <>
              <div className="spread">
                <b>
                  {s.me?.answer !== undefined
                    ? "Yanıtın kaydedildi"
                    : "Görselde kim var?"}
                </b>
                <b>{sec} sn</b>
              </div>
              <progress max={30} value={sec} />
              <div className="answers">
                {s.choices.map((c, i) => (
                  <button
                    disabled={
                      busy || !s.me || s.me.answer !== undefined || sec === 0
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
              <h2>Doğru cevap · {s.correct}</h2>
              {s.me && <p>Bu tur +{s.me.earned || 0} puan</p>}
              <Ranking list={s.ranking} />
              {s.host ? (
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => send("next")}
                >
                  {s.idx + 1 === s.total ? "Podyumu göster" : "Sonraki soru"}
                </button>
              ) : (
                <p>Oyun sahibinin ilerletmesi bekleniyor.</p>
              )}
            </>
          )}
        </section>
      )}
    </main>
  );
}
function Ranking({ list }: { list: View["ranking"] }) {
  return (
    <div className="ranking">
      <h3>Puan tablosu</h3>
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
