import clsx from "clsx";

function bucket(score: number): "signal" | "caution" | "alarm" {
  if (score >= 75) return "signal";
  if (score >= 45) return "caution";
  return "alarm";
}

export default function ScoreDial({ score, size = "md" }: { score: number; size?: "sm" | "md" }) {
  const b = bucket(score);
  return (
    <div
      className={clsx(
        "flex flex-col items-center justify-center rounded-full border-2 font-mono leading-none shrink-0",
        size === "md" ? "h-20 w-20" : "h-12 w-12",
        b === "signal" && "border-signal text-signal bg-signal-soft",
        b === "caution" && "border-caution text-caution bg-caution-soft",
        b === "alarm" && "border-alarm text-alarm bg-alarm-soft"
      )}
      role="img"
      aria-label={`Overall fit score ${score} out of 100`}
    >
      <span className={clsx("font-medium", size === "md" ? "text-2xl" : "text-base")}>{score}</span>
      {size === "md" && <span className="text-[9px] tracking-wider opacity-70">/ 100</span>}
    </div>
  );
}
