interface ScoreBadgeProps {
  score: number | null;
  rating: string | null;
  size?: "sm" | "lg";
}

export default function ScoreBadge({ score, rating, size = "lg" }: ScoreBadgeProps) {
  if (score === null) return null;

  const getColor = (s: number) => {
    if (s < 30) return { bg: "bg-emerald-500/20", text: "text-emerald-400", border: "border-emerald-500/40", ring: "ring-emerald-500/30" };
    if (s < 65) return { bg: "bg-amber-500/20", text: "text-amber-400", border: "border-amber-500/40", ring: "ring-amber-500/30" };
    return { bg: "bg-red-500/20", text: "text-red-400", border: "border-red-500/40", ring: "ring-red-500/30" };
  };

  const c = getColor(score);
  const isLg = size === "lg";

  return (
    <div className="flex flex-col items-center gap-1">
      <div
        className={`score-reveal ${c.bg} ${c.border} ${c.ring} border ring-4 rounded-full flex items-center justify-center
          ${isLg ? "w-24 h-24" : "w-12 h-12"}`}
      >
        <span className={`${c.text} font-bold ${isLg ? "text-3xl" : "text-lg"}`}>
          {Math.round(score)}
        </span>
      </div>
      {rating && (
        <span className={`${c.text} font-medium ${isLg ? "text-sm" : "text-xs"} uppercase tracking-wider`}>
          {rating.replace(/_/g, " ")}
        </span>
      )}
    </div>
  );
}
