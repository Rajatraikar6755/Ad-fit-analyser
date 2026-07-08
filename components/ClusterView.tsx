import { Layers } from "lucide-react";
import type { ClusterSuggestion } from "@/lib/types";

export default function ClusterView({ clusters }: { clusters: ClusterSuggestion[] }) {
  return (
    <section>
      <div className="flex items-center gap-2 mb-1">
        <Layers size={18} className="text-signal" />
        <h2 className="font-display text-2xl">Angle clusters</h2>
      </div>
      <p className="text-sm text-wire mb-4">
        Ads grouped by the marketing angle they run, with page sections tailored to close each
        group&apos;s shared gaps — ranked by traffic risk.
      </p>
      <div className="space-y-4">
        {clusters.map((c, i) => (
          <div key={c.angle} className="rounded-lg border border-line bg-white/60 p-5 sm:p-6">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs text-wire">CLUSTER {String(i + 1).padStart(2, "0")}</span>
              <span className="inline-flex items-center rounded-full border border-line bg-panel px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-wide">
                {c.angle}
              </span>
              <span className="text-xs text-wire">
                {c.adIds.length} ad{c.adIds.length > 1 ? "s" : ""}
              </span>
            </div>

            <div className="mt-3">
              <p className="font-mono text-[10px] uppercase tracking-wider text-alarm mb-1">Shared gaps</p>
              <ul className="text-sm space-y-1 list-disc list-inside">
                {c.sharedGaps.map((g, gi) => (
                  <li key={gi}>{g}</li>
                ))}
              </ul>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {c.recommendedSections.map((s, si) => (
                <div key={si} className="rounded-md bg-panel p-4">
                  <p className="font-display text-base">{s.sectionName}</p>
                  <p className="text-xs text-wire mt-1 mb-2.5">{s.rationale}</p>
                  <blockquote className="border-l-2 border-signal pl-3 font-mono text-[13px] leading-relaxed whitespace-pre-line text-ink/90">
                    {s.draftCopy}
                  </blockquote>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
