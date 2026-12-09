"use client";
import { useLanguage } from "@/components/Language";
import Link from "next/link";
import { useEffect, useState } from "react";
import { deck, groups } from "@/core/dataset";
import { ROUND_MS, points, stageAt } from "@/core/game";
import { enableGameAudio, playGameSound } from "@/core/game-audio";
import { StageImage } from "@/components/StageImage";
type Question = ReturnType<typeof deck>[number];
export default function Solo() {
  const { t, locale } = useLanguage();
  const [game, setGame] = useState<Question[]>([]),
    [index, setIndex] = useState(0),
    [score, setScore] = useState(0);
  function restart() {
    setGame(deck());
    setIndex(0);
    setScore(0);
  }
  useEffect(() => {
    setGame(deck());
  }, []);
  return (
    <main className="work">
      <Link className="back" href="/">
        {t("‹ Oyun salonu")}
      </Link>
      <section className="round panel">
        <div className="spread">
          <span className="eyebrow">{t("TEK OYUNCU")}</span>
          <Link href="/test">{t("Görselleri incele")}</Link>
        </div>
        {!game.length ? (
          <p>{t("Oyun hazırlanıyor…")}</p>
        ) : index === game.length ? (
          <>
            <h1>{t("Oyun tamamlandı")}</h1>
            <p>
              {locale === "en"
                ? `You scored ${score} points in ${game.length} questions.`
                : `${game.length} soruda ${score} puan topladın.`}
            </p>
            <button className="primary" onClick={restart}>
              {t("Tekrar oyna")}
            </button>
          </>
        ) : (
          <SoloRound
            key={index}
            question={game[index]}
            index={index}
            total={game.length}
            score={score}
            onScore={(n) => setScore((s) => s + n)}
            next={() => setIndex((i) => i + 1)}
          />
        )}
      </section>
    </main>
  );
}
function SoloRound({
  question: q,
  index,
  total,
  score,
  onScore,
  next,
}: {
  question: Question;
  index: number;
  total: number;
  score: number;
  onScore: (n: number) => void;
  next: () => void;
}) {
  const { t } = useLanguage();
  const [start, setStart] = useState<number | null>(null),
    [now, setNow] = useState(0),
    [answer, setAnswer] = useState<{ choice: string; earned: number } | null>(
      null,
    );
  const elapsed = start === null ? 0 : Math.max(0, now - start),
    finished = !!answer || elapsed >= ROUND_MS,
    stage = stageAt(0, elapsed);
  useEffect(() => {
    if (start === null || finished) return;
    const timer = setInterval(() => setNow(Date.now()), 150);
    return () => clearInterval(timer);
  }, [start, finished]);
  function choose(choice: string) {
    if (start === null || finished) return;
    const time = Date.now();
    setNow(time);
    if (time - start >= ROUND_MS) return;
    const earned = choice === q.name ? points(stageAt(start, time)) : 0;
    setAnswer({ choice, earned });
    onScore(earned);
    void enableGameAudio().then(() => playGameSound(earned ? "correct" : "incorrect"));
  }
  return (
    <>
      <h1>{t(groups[q.category].title)}</h1>
      <div className="spread">
        <b>
          {t("Soru")} {index + 1} / {total}
        </b>
        <b>
          {score} {t("puan")}
        </b>
      </div>
      <StageImage
        question={q}
        stage={finished ? 4 : stage}
        alt={finished ? q.name : t("Tahmin edilecek görsel")}
        onLoad={() => {
          if (start === null) {
            const t = Date.now();
            setStart(t);
            setNow(t);
          }
        }}
      />
      {finished ? (
        <div aria-live="polite">
          <h2>
            {!answer
              ? t("Süre doldu")
              : answer.earned
                ? t("Doğru tahmin!")
                : t("Yanlış tahmin")}
          </h2>
          <p>
            {t("Doğru cevap ·")} {q.name}　+{answer?.earned ?? 0} {t("puan")}
          </p>
          <button className="primary" onClick={next}>
            {index + 1 === total ? t("Sonucu gör") : t("Sonraki soru")}
          </button>
        </div>
      ) : (
        <>
          <div className="spread">
            <b>{t("Görselde kim var?")}</b>
            <b>
              {Math.ceil((ROUND_MS - elapsed) / 1000)} {t("sn")}
            </b>
          </div>
          <progress max={ROUND_MS} value={ROUND_MS - elapsed} />
          <div className="answers">
            {q.choices.map((c, i) => (
              <button
                key={c}
                disabled={start === null}
                onClick={() => choose(c)}
              >
                {["▲", "◆", "●", "■"][i]}　{c}
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
}
