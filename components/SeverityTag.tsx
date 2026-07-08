import clsx from "clsx";
import type { Severity } from "@/lib/types";

const LABEL: Record<Severity, string> = {
  none: "clean",
  minor: "minor gap",
  moderate: "moderate gap",
  critical: "critical gap",
};

export default function SeverityTag({ severity }: { severity: Severity }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-wide border",
        severity === "none" && "border-signal/40 text-signal bg-signal-soft",
        severity === "minor" && "border-caution/40 text-caution bg-caution-soft",
        severity === "moderate" && "border-caution/60 text-caution bg-caution-soft",
        severity === "critical" && "border-alarm/50 text-alarm bg-alarm-soft"
      )}
    >
      {LABEL[severity]}
    </span>
  );
}
