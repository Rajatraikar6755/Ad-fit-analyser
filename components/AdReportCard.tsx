import type { AdAnalysisReport } from "@/lib/types";
import ScoreDial from "./ScoreDial";
import DimensionRow from "./DimensionRow";

export default function AdReportCard({ report, index }: { report: AdAnalysisReport; index: number }) {
  return (
    <article className="rounded-lg border border-line bg-white/60 p-5 sm:p-6">
      <div className="flex items-start gap-4">
        <ScoreDial score={report.overallFitScore} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-xs text-wire">AD {String(index + 1).padStart(2, "0")}</span>
            <span className="inline-flex items-center rounded-full border border-line bg-panel px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-wide text-ink">
              {report.angle}
            </span>
          </div>
          <h3 className="font-display text-xl mt-1">{report.adSummary}</h3>
          <p className="text-sm text-wire mt-1">{report.verdict}</p>
        </div>
      </div>

      {report.topRisks.length > 0 && (
        <div className="mt-4 rounded-md border border-alarm/30 bg-alarm-soft px-4 py-3">
          <p className="font-mono text-[10px] uppercase tracking-wider text-alarm mb-1.5">
            Biggest bounce risks
          </p>
          <ul className="space-y-1">
            {report.topRisks.map((risk, i) => (
              <li key={i} className="text-sm flex gap-2">
                <span className="font-mono text-alarm shrink-0">{i + 1}.</span>
                <span>{risk}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-2">
        {report.dimensions.map((d) => (
          <DimensionRow key={d.dimension} d={d} />
        ))}
      </div>
    </article>
  );
}
