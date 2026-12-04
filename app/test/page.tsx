"use client";
import { useLanguage } from "@/components/Language";
import Link from "next/link";
import { useState } from "react";
import { questions, groups } from "@/core/dataset";
import { StageImage } from "@/components/StageImage";
import { StageExplanation } from "@/components/StageExplanation";
export default function TestPage() {
  const { t, locale } = useLanguage();
  const [index, select] = useState(0),
    [stage, setStage] = useState(0);
  const q = questions[index];
  return (
    <main className="work">
      <Link className="back" href="/">
        {t("‹ Oyun salonu")}
      </Link>
      <section className="round panel">
        <div className="eyebrow">{t("SÜRESİZ İNCELEME")}</div>
        <h1>{t("Görsel test modu")}</h1>
        <label>
          {t("Görsel seç")}
          <select
            value={index}
            onChange={(e) => {
              select(Number(e.target.value));
              setStage(0);
            }}
          >
            {groups.map((g, c) => (
              <optgroup label={t(g.title)} key={g.kind}>
                {questions.map((item, i) =>
                  item.category === c ? (
                    <option key={i} value={i}>
                      {item.name}
                    </option>
                  ) : null,
                )}
              </optgroup>
            ))}
          </select>
        </label>
        <h2>
          {q.name}{" "}
          <small className="technique">{t(groups[q.category].method)}</small>
        </h2>
        <div className="stage-comparison">
          <figure>
            <figcaption>{t("Orijinal")}</figcaption>
            <StageImage question={q} stage={4} alt={q.name} />
          </figure>
          <figure>
            <figcaption>{t("Seçilen aşama")}</figcaption>
            <StageImage question={q} stage={stage} alt={q.name} />
          </figure>
        </div>
        <div className="practice-stages" aria-label={t("Görsel aşaması")}>
          {[0, 1, 2, 3, 4].map((s) => (
            <button
              key={s}
              aria-pressed={s === stage}
              onClick={() => setStage(s)}
            >
              {s === 4
                ? t("5 · Orijinal")
                : locale === "en"
                  ? `Stage ${s + 1}`
                  : `${s + 1}. aşama`}
            </button>
          ))}
        </div>
        <StageExplanation
          method={groups[q.category].kind}
          stage={stage}
          seed={q.index + 47}
        />
        <div className="practice-actions">
          <button
            className="primary"
            onClick={() => {
              select((index + 1) % questions.length);
              setStage(0);
            }}
          >
            {t("Sonraki görsel")}
          </button>
          <Link className="primary" href="/tek-oyuncu">
            {t("Tek başına oyna")}
          </Link>
        </div>
      </section>
    </main>
  );
}
