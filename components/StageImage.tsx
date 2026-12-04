import { useLanguage } from "@/components/Language";
import { groups, type questions } from "@/core/dataset";
export function StageImage({
  question,
  stage,
  alt,
  onLoad,
}: {
  question: (typeof questions)[number];
  stage: number;
  alt: string;
  onLoad?: () => void;
}) {
  const { t } = useLanguage();
  const src = `/practice/${groups[question.category].kind}-${question.index}-${stage}.png`;
  return (
    <div className="stagebox practice-image">
      <img src={src} alt={alt} onLoad={onLoad} />
      <span className="stage-tag">
        {stage === 4 ? t("Orijinal görsel") : `${t("Aşama")} ${stage + 1} / 5`}
      </span>
    </div>
  );
}
