"use client";
import { useLanguage } from "@/components/Language";
import { useState } from "react";
import Link from "next/link";
import { groups, questions } from "@/core/dataset";
import { useRouter } from "next/navigation";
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
  const router = useRouter(),
    [busy, setBusy] = useState(-1),
    [join, setJoin] = useState(false),
    [error, setError] = useState("");
  async function create(i: number) {
    if (i === 0) {
      router.push("/tek-oyuncu");
      return;
    }
    if (i === 2) {
      setJoin(true);
      return;
    }
    setBusy(i);
    setError("");
    try {
      const res = await fetch("/api/game", {
          method: "POST",
          body: JSON.stringify({ op: "create", solo: false }),
        }),
        r = await res.json();
      if (!res.ok) throw Error(r.error);
      router.push("/room/" + r.pin);
    } catch (e) {
      setError((e as Error).message);
      setBusy(-1);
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
              {t("30 sn / tur")}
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
              <button disabled={busy !== -1} onClick={() => create(i)}>
                {i === 0 ? (
                  <Play size={14} fill="currentColor" />
                ) : i === 1 ? (
                  <Users size={15} />
                ) : (
                  <DoorOpen size={15} />
                )}{" "}
                {busy === i ? t("Açılıyor…") : t(action)}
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
        {error && <p role="alert">{t(error)}</p>}
      </section>
      <section>
        <h2>
          <LayoutGrid /> {t("Kategoriler")}
        </h2>
        <div className="cat-grid">
          {groups.map(({ title: name, method, kind, names, id }) => (
            <article className="cat" key={name}>
              <div className={"catpic " + kind}>
                {id === "bonus" ? <strong aria-hidden="true">?</strong> : <img alt="" src={"/art/" + kind + ".png"} />}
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
