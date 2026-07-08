import { AlertTriangle } from "lucide-react";
import type { LandingPageSnapshot as Snapshot } from "@/lib/types";

export default function LandingPageSnapshot({ page }: { page: Snapshot }) {
  return (
    <div className="rounded-lg border border-line bg-white/60 p-5 sm:p-6">
      <p className="font-mono text-[10px] uppercase tracking-wider text-wire mb-2">
        What we read from the landing page
      </p>
      <div className="flex flex-col sm:flex-row gap-5">
        {page.screenshotBase64 && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`data:image/png;base64,${page.screenshotBase64}`}
            alt="Above-the-fold screenshot of the landing page"
            className="w-full sm:w-56 rounded-md border border-line object-cover object-top shrink-0"
          />
        )}
        <div className="min-w-0 flex-1 space-y-2">
          <p className="font-display text-lg truncate">{page.extractedHeadline}</p>
          <p className="text-sm text-wire truncate">{page.url}</p>
          <p className="text-sm leading-relaxed line-clamp-3">{page.metaDescription}</p>
          <p className="font-mono text-xs text-wire">{page.wordCount.toLocaleString()} words extracted</p>
        </div>
      </div>
      {page.extractionWarning && (
        <div className="mt-4 flex gap-2 rounded-md border border-caution/40 bg-caution-soft px-3 py-2.5 text-sm">
          <AlertTriangle size={16} className="shrink-0 mt-0.5 text-caution" />
          <span>{page.extractionWarning}</span>
        </div>
      )}
    </div>
  );
}
