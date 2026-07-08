"use client";

import { useState } from "react";
import { Plus, Sparkles, Loader2, AlertCircle, Camera } from "lucide-react";
import AdInputCard, { type AdDraft } from "@/components/AdInputCard";
import LandingPageSnapshot from "@/components/LandingPageSnapshot";
import AdReportCard from "@/components/AdReportCard";
import ClusterView from "@/components/ClusterView";
import type { AnalysisResponse } from "@/lib/types";
import { EXAMPLE_ADS, EXAMPLE_LANDING_PAGE_TEXT } from "@/lib/example";

const LOADING_MESSAGES = [
  "Reading your landing page copy...",
  "Running heuristic OCR on ad images...",
  "Comparing target personas between ad and page...",
  "Validating the offer and discount alignment...",
  "Double-checking product framing and benefits...",
  "Analyzing social proof and credibility markers...",
  "Scanning page for unaddressed customer objections...",
  "Measuring above-the-fold visual continuity...",
  "Clustering marketing angles across ads...",
  "Almost there! Just assembling the final report...",
  "Hang on, finishing up standard checks...",
  "Finalizing your continuity score..."
];

function newAd(): AdDraft {
  return { id: crypto.randomUUID(), text: "" };
}

export default function Home() {
  const [url, setUrl] = useState("");
  const [pasteMode, setPasteMode] = useState(false);
  const [pastedContent, setPastedContent] = useState("");
  const [captureScreenshot, setCaptureScreenshot] = useState(true);
  const [ads, setAds] = useState<AdDraft[]>([newAd()]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ error: string; detail?: string } | null>(null);
  const [result, setResult] = useState<AnalysisResponse | null>(null);
  const [progress, setProgress] = useState(0);
  const [loadingMessage, setLoadingMessage] = useState("");

  function loadExample() {
    setPasteMode(true);
    setUrl("");
    setPastedContent(EXAMPLE_LANDING_PAGE_TEXT);
    setAds(EXAMPLE_ADS.map((a) => ({ id: crypto.randomUUID(), text: a.text })));
    setResult(null);
    setError(null);
  }

  function updateAd(id: string, next: AdDraft) {
    setAds((prev) => prev.map((a) => (a.id === id ? next : a)));
  }
  function removeAd(id: string) {
    setAds((prev) => prev.filter((a) => a.id !== id));
  }

  const canSubmit =
    (pasteMode ? pastedContent.trim().length > 20 : /^https?:\/\/.+/.test(url.trim())) &&
    ads.some((a) => a.text.trim() || a.imageBase64) &&
    !loading;

  async function handleSubmit() {
    setLoading(true);
    setError(null);
    setResult(null);
    setProgress(0);
    setLoadingMessage(LOADING_MESSAGES[0] || "");

    // Start progress interval
    let currentProgress = 0;
    const progressInterval = setInterval(() => {
      if (currentProgress < 30) {
        currentProgress += Math.random() * 4 + 2;
      } else if (currentProgress < 60) {
        currentProgress += Math.random() * 2 + 1;
      } else if (currentProgress < 85) {
        currentProgress += Math.random() * 1 + 0.5;
      } else if (currentProgress < 95) {
        currentProgress += 0.2;
      } else if (currentProgress < 98) {
        currentProgress += 0.05;
      }
      setProgress(Math.min(currentProgress, 99));
    }, 200);

    // Start message rotation interval
    let messageIndex = 0;
    const messageInterval = setInterval(() => {
      messageIndex = (messageIndex + 1) % LOADING_MESSAGES.length;
      setLoadingMessage(LOADING_MESSAGES[messageIndex] || "");
    }, 2500);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          landingPageUrl: pasteMode ? undefined : url.trim(),
          pastedPageContent: pasteMode ? pastedContent.trim() : undefined,
          captureScreenshot: !pasteMode && captureScreenshot,
          ads: ads
            .filter((a) => a.text.trim() || a.imageBase64)
            .map((a) => ({
              id: a.id,
              text: a.text,
              imageBase64: a.imageBase64,
              imageMediaType: a.imageMediaType,
            })),
        }),
      });
      const data = await res.json();
      
      clearInterval(progressInterval);
      clearInterval(messageInterval);
      
      if (!res.ok) {
        setError(data);
      } else {
        setProgress(100);
        setResult(data as AnalysisResponse);
      }
    } catch (err) {
      clearInterval(progressInterval);
      clearInterval(messageInterval);
      setError({ error: "Network error", detail: err instanceof Error ? err.message : String(err) });
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-5 py-12 sm:py-16">
      {/* Masthead */}
      <header className="mb-10">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-wire mb-3">
          Ad &rarr; Landing Page Fit Analyzer
        </p>
        <h1 className="font-display text-4xl sm:text-[2.75rem] leading-[1.1]">
          Does your page keep the promise your ad made?
        </h1>
        <p className="text-wire mt-3 max-w-xl leading-relaxed">
          Paste one or more ads and the landing page they click through to. We check persona,
          offer, product framing, proof, objections, and above-the-fold continuity — the six
          places a click quietly turns into a bounce.
        </p>
      </header>

      {/* Input panel */}
      <section className="rounded-lg border border-line bg-white/60 p-5 sm:p-6 space-y-5">
        <div>
          <div className="flex items-center justify-between">
            <label className="font-mono text-[10px] uppercase tracking-wider text-wire">
              Landing page
            </label>
            <button
              type="button"
              onClick={() => setPasteMode((v) => !v)}
              className="text-xs text-signal hover:underline"
            >
              {pasteMode ? "Use a URL instead" : "Paste content instead"}
            </button>
          </div>

          {pasteMode ? (
            <textarea
              value={pastedContent}
              onChange={(e) => setPastedContent(e.target.value)}
              rows={6}
              placeholder="Paste the landing page's visible text (or full HTML) here — useful for pages behind a login, blocked to bots, or rendered client-side."
              className="mt-2 w-full resize-none rounded-md border border-line bg-paper px-3 py-2.5 text-sm leading-relaxed placeholder:text-wire/70 focus:border-signal outline-none"
            />
          ) : (
            <>
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com/landing-page"
                className="mt-2 w-full rounded-md border border-line bg-paper px-3 py-2.5 text-sm focus:border-signal outline-none"
              />
              <label className="mt-2 flex items-center gap-2 text-xs text-wire">
                <input
                  type="checkbox"
                  checked={captureScreenshot}
                  onChange={(e) => setCaptureScreenshot(e.target.checked)}
                  className="accent-signal"
                />
                <Camera size={13} />
                Capture a real above-the-fold screenshot for the continuity check (falls back
                automatically if unavailable)
              </label>
            </>
          )}
        </div>

        <div>
          <label className="font-mono text-[10px] uppercase tracking-wider text-wire">
            Ads ({ads.length}/8)
          </label>
          <div className="mt-2 space-y-3">
            {ads.map((ad, i) => (
              <AdInputCard
                key={ad.id}
                ad={ad}
                index={i}
                onChange={(next) => updateAd(ad.id, next)}
                onRemove={() => removeAd(ad.id)}
                removable={ads.length > 1}
              />
            ))}
          </div>
          {ads.length < 8 && (
            <button
              type="button"
              onClick={() => setAds((prev) => [...prev, newAd()])}
              className="mt-3 inline-flex items-center gap-1.5 text-sm text-signal hover:underline"
            >
              <Plus size={15} /> Add another ad
            </button>
          )}
        </div>

        <div className="flex items-center gap-4 pt-1">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="inline-flex items-center gap-2 rounded-md bg-ink px-5 py-2.5 text-sm font-medium text-paper disabled:opacity-40 disabled:cursor-not-allowed hover:bg-ink/90 transition-colors"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            {loading ? "Analyzing fit…" : "Run fit analysis"}
          </button>
          <button type="button" onClick={loadExample} className="text-sm text-wire hover:text-signal hover:underline">
            Load an example
          </button>
        </div>
      </section>

      {/* Error */}
      {error && (
        <div className="mt-6 flex gap-2 rounded-md border border-alarm/40 bg-alarm-soft px-4 py-3 text-sm">
          <AlertCircle size={16} className="shrink-0 mt-0.5 text-alarm" />
          <div>
            <p className="font-medium text-alarm">{error.error}</p>
            {error.detail && <p className="text-ink/80 mt-0.5">{error.detail}</p>}
          </div>
        </div>
      )}

      {/* Loading Screen */}
      {loading && (
        <div className="mt-8 rounded-lg border border-line bg-white/60 p-6 sm:p-8 text-center space-y-6 shadow-sm transition-all duration-300">
          <div className="flex flex-col items-center justify-center space-y-4">
            <div className="relative w-20 h-20 flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90">
                <circle
                  cx="40"
                  cy="40"
                  r="34"
                  className="text-line"
                  strokeWidth="5"
                  stroke="currentColor"
                  fill="transparent"
                />
                <circle
                  cx="40"
                  cy="40"
                  r="34"
                  className="text-signal transition-all duration-200 ease-out"
                  strokeWidth="5"
                  strokeDasharray={2 * Math.PI * 34}
                  strokeDashoffset={2 * Math.PI * 34 * (1 - progress / 100)}
                  strokeLinecap="round"
                  stroke="currentColor"
                  fill="transparent"
                />
              </svg>
              <div className="absolute font-mono text-base font-bold text-ink">
                {Math.round(progress)}%
              </div>
            </div>
            
            <div className="space-y-1.5 max-w-sm mx-auto">
              <h3 className="font-display text-xl leading-tight">Analyzing continuity fit...</h3>
              <p className="font-mono text-[10px] uppercase tracking-wider text-wire min-h-[30px] flex items-center justify-center">
                {loadingMessage}
              </p>
            </div>
          </div>

          <div className="w-full bg-line/50 rounded-full h-1 overflow-hidden">
            <div
              className="bg-signal h-1 rounded-full transition-all duration-200 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Results */}
      {result && (
        <div className="mt-10 space-y-8">
          <LandingPageSnapshot page={result.landingPage} />

          <section>
            <h2 className="font-display text-2xl mb-4">Per-ad reports</h2>
            <div className="space-y-5">
              {result.ads.map((report, i) => (
                <AdReportCard key={report.adId} report={report} index={i} />
              ))}
            </div>
          </section>

          {result.clusters && <ClusterView clusters={result.clusters} />}
        </div>
      )}

      <footer className="mt-16 text-xs text-wire">
        Uses Claude for analysis and clustering. Nothing you paste is stored — each run is
        stateless.
      </footer>
    </main>
  );
}
