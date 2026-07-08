"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import clsx from "clsx";
import type { DimensionAnalysis } from "@/lib/types";
import { DIMENSION_LABELS, DIMENSION_BLURBS } from "@/lib/types";
import SeverityTag from "./SeverityTag";

export default function DimensionRow({ d }: { d: DimensionAnalysis }) {
  const [open, setOpen] = useState(d.severity === "critical");

  return (
    <div className="border-t border-line first:border-t-0">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-3 py-3 text-left"
        aria-expanded={open}
      >
        <ChevronDown
          size={16}
          className={clsx("shrink-0 text-wire transition-transform", open && "rotate-180")}
        />
        <span className="font-display text-base w-44 shrink-0">{DIMENSION_LABELS[d.dimension]}</span>
        <span className="hidden md:block text-sm text-wire flex-1 truncate">{DIMENSION_BLURBS[d.dimension]}</span>
        <span className="font-mono text-xs text-wire shrink-0">{d.matchScore}/100</span>
        <SeverityTag severity={d.severity} />
      </button>

      {open && (
        <div className="pb-4 pl-7">
          <div className="flex gap-4 rounded-md bg-panel p-4">
            <div className="flex-1 min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-wider text-wire mb-1">The ad signals</p>
              <p className="text-sm leading-relaxed">{d.adSignal}</p>
            </div>
            <div className="seam" data-severity={d.severity} />
            <div className="flex-1 min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-wider text-wire mb-1">The page shows</p>
              <p className="text-sm leading-relaxed">{d.pageSignal}</p>
            </div>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-alarm mb-1">Gap</p>
              <p className="text-sm leading-relaxed">{d.gap}</p>
            </div>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-signal mb-1">Fix</p>
              <p className="text-sm leading-relaxed">{d.fix}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
