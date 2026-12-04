import { useLanguage } from "./Language";
import { revealParams, type Method } from "@/core/dip";

export function StageExplanation({
  method,
  stage,
  seed,
}: {
  method: Method;
  stage: number;
  seed: number;
}) {
  const { locale } = useLanguage();
  const en = locale === "en";
  const p = revealParams(stage, seed);
  let setting: string, description: string;
  if (!p) {
    setting = en ? "Original · no filter" : "Orijinal · filtre kapalı";
    description = en
      ? "The original colors, edges and fine details are visible. Both panels now show the same image."
      : "Özgün renkler, kenarlar ve ince ayrıntılar görünür. İki panelde de aynı görsel bulunur.";
  } else
    switch (method) {
      case "blur":
        setting = en
          ? `Sigma ${p.sigma} px · ${p.kernel} × ${p.kernel} kernel`
          : `Sigma ${p.sigma} px · ${p.kernel} × ${p.kernel} çekirdek`;
        description = en
          ? "Each pixel takes a weighted average of its neighbors. Compare the eyes and hairline: a wider kernel and larger sigma blend these edges over a larger area. As both shrink, the features sharpen."
          : "Her piksel, komşularının ağırlıklı ortalamasını alır. Gözleri ve saç çizgisini karşılaştır: geniş çekirdek ve yüksek sigma bu kenarları daha geniş bir alana yayar. İkisi küçüldükçe yüz hatları keskinleşir.";
        break;
      case "threshold":
        setting = en
          ? `Luminance threshold T = ${p.threshold} / 255`
          : `Parlaklık eşiği T = ${p.threshold} / 255`;
        description =
          (en
            ? "The character’s luminance is Y = 0.299R + 0.587G + 0.114B. Pixels with Y > T turn white and the rest turn black. "
            : "Karakterin parlaklığı Y = 0,299R + 0,587G + 0,114B ile hesaplanır. Y > T olan pikseller beyaza, diğerleri siyaha döner. ") +
          (stage === 0
            ? en
              ? "No pixel exceeds 255, so only the silhouette is visible."
              : "Hiçbir piksel 255’i aşamadığı için yalnızca silüet görünür."
            : en
              ? "Lowering T reveals more internal shapes in white."
              : "Eşik düştükçe karakterin iç hatları beyaz alanlar halinde belirir.");
        break;
      case "pixel":
        setting = en
          ? `Downsampled longest edge: ${p.resolution} px`
          : `Küçültülen görselin uzun kenarı: ${p.resolution} piksel`;
        description = en
          ? "The image is reduced by averaging colors over each source area. Nearest-neighbor enlargement turns those averages into solid blocks. Watch the crest and facial features emerge as the grid gains pixels."
          : "Görsel küçültülürken her bölgenin ortalama rengi alınır. En yakın komşuyla tekrar büyütülünce bu renkler tek renkli bloklara dönüşür. Çözünürlük arttıkça formadaki arma ve yüz hatları seçilir.";
        break;
      case "noise": {
        const percent = Math.round((p.noise / 255) * 100);
        setting = en
          ? `${percent}% probability per pixel · half salt, half pepper`
          : `Piksel başına %${percent} olasılık · eşit olasılıkla tuz veya biber`;
        description = en
          ? "Selected pixels become pure white (salt) or black (pepper). Each stage reuses the same random pattern. As the probability falls, more original pixels show through and the portrait becomes easier to recognize."
          : "Seçilen pikseller tam beyaz (tuz) veya siyah (biber) olur. Her aşamada aynı rastgele desen kullanılır. Olasılık düştükçe özgün piksellerin daha fazlası görünür ve portreyi tanımak kolaylaşır.";
        break;
      }
    }
  return (
    <div className="stage-explanation" aria-live="polite">
      <strong>{setting}</strong>
      <p>{description}</p>
    </div>
  );
}
