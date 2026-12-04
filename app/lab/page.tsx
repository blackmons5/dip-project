"use client";
import { useLanguage } from "@/components/Language";
import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import Link from "next/link";
import type * as CV from "@techstark/opencv-js";
import {
  defaults,
  processors,
  type Raster,
  type Method,
  type Params,
} from "@/core/dip";
import { metrics } from "@/core/metrics";
const names = {
  blur: "Gauss bulanıklaştırma",
  threshold: "Eşikleme",
  pixel: "Pikselleştirme",
  noise: "Gürültü",
};
const theory = {
  blur: "Gauss çekirdeği, komşu piksellerin ağırlıklı ortalamasını alır. Ağırlık uzaklıkla exp(−r² / 2σ²) oranında azalır. Sigma yayılımı, çekirdek boyutu ise hesaplamaya katılan alanı belirler.",
  threshold:
    "Parlaklık Y = 0,299R + 0,587G + 0,114B olarak hesaplanır. Y eşikten büyükse piksel beyaz, diğer durumda siyah olur. Alfa kanalı ön plan maskesini korur.",
  pixel:
    "Küçültmede her kaynak pikselin kapladığı alan oranıyla ağırlıklı ortalama alınır. Büyütmede en yakın komşu seçildiği için blokların keskin kenarları korunur.",
  noise:
    "Gauss gürültüsü için Box–Muller dönüşümüyle üretilen normal dağılımlı değer piksellere eklenir. Tuz-biber kipinde seçilen pikseller siyaha veya beyaza dönüşür. Sonuç [0, 255] aralığına kırpılır.",
};
type Api = typeof CV;
function cvBlur(cv: Api, im: Raster, p: Params): Raster {
  const src = cv.matFromArray(im.height, im.width, cv.CV_8UC4, im.data),
    dst = new cv.Mat();
  try {
    cv.GaussianBlur(
      src,
      dst,
      new cv.Size(p.kernel, p.kernel),
      p.sigma,
      p.sigma,
      cv.BORDER_REPLICATE,
    );
    const data = new Uint8ClampedArray(dst.data);
    for (let i = 3; i < data.length; i += 4) data[i] = im.data[i];
    return { ...im, data };
  } finally {
    src.delete();
    dst.delete();
  }
}
export default function Lab() {
  const { t } = useLanguage();
  const [cv, setCv] = useState<Api | null>(null),
    [method, setMethod] = useState<Method>("blur"),
    [p, setP] = useState(defaults),
    [src, source] = useState("/art/island.png"),
    [im, input] = useState<Raster | null>(null),
    [score, result] = useState<ReturnType<typeof metrics> | null>(null),
    [err, error] = useState("");
  const original = useRef<HTMLCanvasElement>(null),
    processed = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let active = true;
    const image = new Image();
    image.onload = () => {
      if (!active || !original.current) return;
      const scale = Math.min(1, 400 / Math.max(image.width, image.height)),
        c = original.current;
      c.width = Math.max(1, Math.round(image.width * scale));
      c.height = Math.max(1, Math.round(image.height * scale));
      const ctx = c.getContext("2d")!;
      ctx.drawImage(image, 0, 0, c.width, c.height);
      const d = ctx.getImageData(0, 0, c.width, c.height);
      input({ width: d.width, height: d.height, data: d.data });
      error("");
    };
    image.onerror = () => error("Bu görsel açılamadı. PNG veya JPEG deneyin.");
    image.src = src;
    return () => {
      active = false;
      if (src.startsWith("blob:")) URL.revokeObjectURL(src);
    };
  }, [src]);
  useEffect(() => {
    if (!im || !processed.current) return;
    const out =
        method === "blur" && cv ? cvBlur(cv, im, p) : processors[method](im, p),
      c = processed.current;
    c.width = im.width;
    c.height = im.height;
    c.getContext("2d")!.putImageData(
      new ImageData(new Uint8ClampedArray(out.data), im.width, im.height),
      0,
      0,
    );
    result(metrics(im, out));
  }, [im, p, method, cv]);
  const slider = (
    key: "sigma" | "kernel" | "threshold" | "resolution" | "noise",
    label: string,
    min: number,
    max: number,
    step = 1,
  ) => (
    <label>
      {t(label)} · {p[key]}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={p[key]}
        onChange={(e) => setP({ ...p, [key]: Number(e.target.value) })}
      />
    </label>
  );
  return (
    <main className="work lab">
      <Script
        src="/vendor/opencv.js"
        onReady={() => {
          void (window as unknown as { cv: Promise<Api> }).cv.then((api) =>
            setCv(() => api),
          );
        }}
      />
      <Link className="back" href="/">
        {t("‹ Oyun salonu")}
      </Link>
      <div className="panel">
        <div className="eyebrow">{t("DİJİTAL GÖRÜNTÜ İŞLEME")}</div>
        <h1>{t("Görüntü laboratuvarı")}</h1>
        <div className="controls">
          <label>
            {t("Görsel yükle")}
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                if (e.target.files?.[0])
                  source(URL.createObjectURL(e.target.files[0]));
              }}
            />
          </label>
          <label>
            {t("Algoritma")}
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as Method)}
            >
              {Object.entries(names).map(([k, n]) => (
                <option key={k} value={k}>
                  {t(n)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {err && <p role="alert">{t(err)}</p>}
        <div className="controls">
          {method === "blur" ? (
            <>
              {slider("sigma", "Gauss sigma", 0.5, 15, 0.5)}
              {slider("kernel", "Çekirdek boyutu", 1, 43, 2)}
            </>
          ) : method === "threshold" ? (
            slider("threshold", "Eşik değeri", 0, 255)
          ) : method === "pixel" ? (
            slider("resolution", "Uzun kenar çözünürlüğü", 1, 400)
          ) : (
            <>
              {slider("noise", "Gürültü yoğunluğu", 0, 255)}
              <label>
                {t("Gürültü türü")}
                <select
                  value={p.salt ? "salt" : "gauss"}
                  onChange={(e) =>
                    setP({ ...p, salt: e.target.value === "salt" })
                  }
                >
                  <option value="gauss">{t("Gauss")}</option>
                  <option value="salt">{t("Tuz ve biber")}</option>
                </select>
              </label>
            </>
          )}
        </div>
        <div className="compare">
          <figure>
            <figcaption>{t("Orijinal")}</figcaption>
            <canvas ref={original} />
          </figure>
          <figure>
            <figcaption>{t("İşlenmiş")}</figcaption>
            <canvas ref={processed} />
          </figure>
        </div>
        <h3>{t(names[method])}</h3>
        <p>{t(theory[method])}</p>
        {score && (
          <>
            <div className="metrics">
              {[
                ["MSE", score.mse.toFixed(2)],
                [
                  "PSNR",
                  Number.isFinite(score.psnr)
                    ? score.psnr.toFixed(2) + " dB"
                    : "∞ dB",
                ],
                ["SSIM", score.ssim.toFixed(4)],
              ].map(([k, v]) => (
                <div key={k}>
                  {k}
                  <b>{v}</b>
                </div>
              ))}
            </div>
            <h3>{t("Parlaklık histogramı")}</h3>
            <p>{t("Mor · orijinal　 Yeşil · işlenmiş")}</p>
            <div
              className="hist"
              role="img"
              aria-label={t(
                "32 parlaklık aralığında orijinal ve işlenmiş piksel dağılımı",
              )}
            >
              {score.hist[0].map((n, i) => {
                const max = Math.max(1, ...score.hist.flat()),
                  v = score.hist[1][i];
                return (
                  <span
                    key={i}
                    style={{
                      flex: 1,
                      height: "100%",
                      display: "flex",
                      alignItems: "end",
                    }}
                  >
                    <i style={{ height: (100 * n) / max + "%" }} />
                    <i
                      style={{
                        height: (100 * v) / max + "%",
                        background: "#84dec2",
                      }}
                    />
                  </span>
                );
              })}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
