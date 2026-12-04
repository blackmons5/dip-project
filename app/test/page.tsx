"use client";
import Link from "next/link";
import { useState } from "react";
import { questions, groups } from "@/core/dataset";
import { StageImage } from "@/components/StageImage";
export default function TestPage() {
  const [index, select] = useState(0),
    [stage, setStage] = useState(0);
  const q = questions[index];
  return (
    <main className="work">
      <Link className="back" href="/">
        ‹ Oyun salonu
      </Link>
      <section className="round panel">
        <div className="eyebrow">SÜRESİZ İNCELEME</div>
        <h1>Görsel test modu</h1>
        <label>
          Görsel seç
          <select
            value={index}
            onChange={(e) => {
              select(Number(e.target.value));
              setStage(0);
            }}
          >
            {groups.map((g, c) => (
              <optgroup label={g.title} key={g.kind}>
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
          <small className="technique">{groups[q.category].method}</small>
        </h2>
        <StageImage question={q} stage={stage} alt={q.name} />
        <div className="practice-stages" aria-label="Görsel aşaması">
          {[0, 1, 2, 3, 4].map((s) => (
            <button
              key={s}
              aria-pressed={s === stage}
              onClick={() => setStage(s)}
            >
              {s === 4 ? "5 · Orijinal" : s + 1 + ". aşama"}
            </button>
          ))}
        </div>
        <div className="practice-actions">
          <button
            className="primary"
            onClick={() => {
              select((index + 1) % questions.length);
              setStage(0);
            }}
          >
            Sonraki görsel
          </button>
          <Link className="primary" href="/tek-oyuncu">
            Tek başına oyna
          </Link>
        </div>
      </section>
    </main>
  );
}
