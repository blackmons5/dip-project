"use client";
import { useLanguage } from "@/components/Language";
import { useRef, useState } from "react";
import Link from "next/link";
import {
  categoryCountsTotal,
  defaultCategoryCounts,
  groups,
  LOBBY_SIZE,
  questions,
} from "@/core/dataset";
import { useRouter } from "next/navigation";
import { LOBBY_ROUND_MS } from "@/core/game";
import {
  Gamepad2,
  Play,
  Users,
  DoorOpen,
  Layers3,
  Clock3,
  ScanLine,
  LayoutGrid,
  Joystick,
  X,
} from "lucide-react";
const modes = [
  {
    title: "Tek oyuncu",
    desc: "Kendi hızında tahmin et, en yüksek puanı hedefle.",
    action: "Oyuna başla",
    Icon: Joystick,
    style: "violet",
  },
  {
    title: "Oyun kur",
    desc: "Bir oda oluştur ve arkadaşlarınla birlikte oyna.",
    action: "Oda oluştur",
    Icon: Users,
    style: "mint",
  },
  {
    title: "Oyuna katıl",
    desc: "Oyun PIN’ini gir ve yarışmaya dahil ol.",
    action: "PIN ile katıl",
    Icon: DoorOpen,
    style: "peach",
  },
];
export default function Home() {
  const { t } = useLanguage();
  const lobbyDialog = useRef<HTMLDialogElement>(null);
  const router = useRouter(),
    [busy, setBusy] = useState(false),
    [join, setJoin] = useState(false),
    [counts, setCounts] = useState(defaultCategoryCounts),
    [error, setError] = useState("");
  const total = categoryCountsTotal(counts);
  function openMode(i: number) {
    if (i === 0) router.push("/tek-oyuncu");
    else if (i === 2) setJoin(true);
    else lobbyDialog.current?.showModal();
  }
  async function create() {
    if (busy || total !== LOBBY_SIZE) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/game", {
          method: "POST",
          body: JSON.stringify({ op: "create", categoryCounts: counts }),
        }),
        r = await res.json();
      if (!res.ok) throw Error(r.error);
      router.push("/room/" + r.pin);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <main className="home">
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="livepixel" /> {t("GÖRÜNTÜ TAHMİN OYUNU")}
          </div>
          <h1>
            {t("Gizemli")} <em>{t("Piksel")}</em>
          </h1>
          <p>
            {t("Görsel netleşmeden tahminini yap.")}
            <br />
            {t("Ne kadar erken bilirsen o kadar çok puan!")}
          </p>
          <div className="pills">
            <span>
              <Layers3 />
              {questions.length} {t("soru")}
            </span>
            <span>
              <ScanLine />
              {t("5 aşama")}
            </span>
            <span>
              <Clock3 />
              {LOBBY_ROUND_MS / 1000} {t("sn / yarışma turu")}
            </span>
          </div>
        </div>
        <div className="hero-art">
          <img
            src="/art/island.png"
            alt={t("Mor piksel adanın üzerinde yüzen altın soru küpü")}
          />
        </div>
      </section>
      <section>
        <h2>
          <Gamepad2 /> {t("Oyun modları")}
        </h2>
        <div className="mode-grid">
          {modes.map(({ title, desc, action, Icon, style }, i) => (
            <article key={title} className={"mode " + style}>
              <div className="modeicon">
                <Icon size={25} />
              </div>
              <h3>{t(title)}</h3>
              <p>{t(desc)}</p>
              <button disabled={busy} onClick={() => openMode(i)}>
                {i === 0 ? (
                  <Play size={14} fill="currentColor" />
                ) : i === 1 ? (
                  <Users size={15} />
                ) : (
                  <DoorOpen size={15} />
                )}{" "}
                {t(action)}
              </button>
            </article>
          ))}
        </div>
        <Link className="test-entry" href="/test">
          <ScanLine size={20} /> {t("Görsel test modu")}{" "}
          <small>
            {questions.length} {t("görsel · Süresiz")}
          </small>
        </Link>
      </section>
      <section>
        <h2>
          <LayoutGrid /> {t("Kategoriler")}
        </h2>
        <div className="cat-grid">
          {groups.map(({ title: name, method, kind, names }) => (
            <article className="cat" key={name}>
              <div className={"catpic " + kind}>
                <img alt="" src={"/art/" + kind + ".png"} />
              </div>
              <div>
                <h4>{t(name)}</h4>
                <p>{t(method)}</p>
                <small>
                  {names.length} {t("soru")}
                </small>
              </div>
            </article>
          ))}
        </div>
      </section>
      <dialog
        ref={lobbyDialog}
        className="panel dialog lobby-settings"
        aria-labelledby="lobby-settings-title"
        onCancel={(e) => { if (busy) e.preventDefault(); }}
        onClose={() => setError("")}
      >
        <form onSubmit={(e) => { e.preventDefault(); void create(); }}>
          <button
            type="button"
            className="close"
            aria-label={t("Kapat")}
            disabled={busy}
            onClick={() => lobbyDialog.current?.close()}
          >
            <X />
          </button>
          <h2 id="lobby-settings-title">{t("Lobi ayarları")}</h2>
          <p>{t("15 görseli kategorilere dağıt. Görseller rastgele seçilir.")}</p>
          <div className="lobby-counts">
            {groups.map(({ id, title, names }) => (
              <label key={id}>
                <span>{t(title)}</span>
                <select
                  value={counts[id]}
                  disabled={busy}
                  onChange={(e) => {
                    const count = Number(e.currentTarget.value);
                    setCounts((previous) => ({ ...previous, [id]: count }));
                  }}
                >
                  {Array.from({ length: names.length + 1 }, (_, count) => (
                    <option key={count} value={count}>{count}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <p className="lobby-total" aria-live="polite">
            {t("Seçilen görsel")}{": "}{total} / {LOBBY_SIZE}
          </p>
          {error && <p role="alert">{t(error)}</p>}
          <button className="primary" disabled={busy || total !== LOBBY_SIZE}>
            {t(busy ? "Açılıyor…" : "Oda oluştur")}
          </button>
        </form>
      </dialog>
      {join && (
        <div className="overlay">
          <form
            className="panel dialog"
            onSubmit={(e) => {
              e.preventDefault();
              router.push("/room/" + new FormData(e.currentTarget).get("pin"));
            }}
          >
            <button
              type="button"
              className="close"
              aria-label={t("Kapat")}
              onClick={() => setJoin(false)}
            >
              <X />
            </button>
            <h2>{t("Oyuna katıl")}</h2>
            <label>
              {t("6 haneli oyun PIN’i")}
              <input
                name="pin"
                autoFocus
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                required
              />
            </label>
            <button className="primary">{t("Devam et")}</button>
          </form>
        </div>
      )}
    </main>
  );
}
