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
  const src = `/practice/${groups[question.category].kind}-${question.index}-${stage}.png`;
  return (
    <div className="stagebox practice-image">
      <img src={src} alt={alt} onLoad={onLoad} />
      <span className="stage-tag">
        {stage === 4 ? "Orijinal görsel" : `Aşama ${stage + 1} / 5`}
      </span>
    </div>
  );
}
