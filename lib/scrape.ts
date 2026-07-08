import * as cheerio from "cheerio";
import type { LandingPageSnapshot } from "./types";

const FETCH_TIMEOUT_MS = 12_000;
const MAX_FULL_TEXT_CHARS = 8_000; // keep prompt size sane; page copy tail rarely
// changes the verdict on offer/proof/objection dimensions, which mostly live
// in the first two-thirds of a page.

// Elements that never carry above-the-fold *page promise* content.
const NOISE_SELECTORS = [
  "script",
  "style",
  "noscript",
  "svg",
  "iframe",
  "template",
  "nav",
  "footer",
  "[aria-hidden='true']",
];

// Heuristic "hero" selectors, checked in priority order. Real above-the-fold
// detection needs a rendered viewport (see screenshot.ts) — this is the
// no-browser fallback, and it's deliberately generous rather than clever:
// grabbing the first substantial heading + surrounding text gets close
// enough for a text-based continuity check on the vast majority of marketing
// pages, which put their promise in the first DOM section by convention.
const HERO_SELECTORS = [
  "header",
  "[class*='hero' i]",
  "[id*='hero' i]",
  "main > section:first-of-type",
  "main",
  "body",
];

function stripNoise($: cheerio.CheerioAPI) {
  NOISE_SELECTORS.forEach((sel) => $(sel).remove());
}

function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function findCtaText($: cheerio.CheerioAPI): string[] {
  const ctas = new Set<string>();
  $("a, button")
    .slice(0, 40)
    .each((_, el) => {
      const t = collapseWhitespace($(el).text());
      if (t && t.length > 1 && t.length < 60) ctas.add(t);
    });
  return Array.from(ctas).slice(0, 8);
}

export async function fetchLandingPage(url: string): Promise<LandingPageSnapshot> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  let html: string;
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        // A real UA matters: a lot of marketing sites serve near-empty
        // shells to obvious bot user agents.
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    if (!res.ok) {
      throw new Error(`Landing page responded with HTTP ${res.status}`);
    }
    html = await res.text();
  } catch (err) {
    clearTimeout(timeout);
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(
        "Timed out fetching the landing page (12s). If it's behind a login wall, bot protection, or is a slow SPA, use 'Paste content instead' below."
      );
    }
    throw new Error(
      `Couldn't fetch that URL (${err instanceof Error ? err.message : "unknown error"}). Try 'Paste content instead' if the page blocks server-side fetches.`
    );
  } finally {
    clearTimeout(timeout);
  }

  return parseLandingPageHtml(html, url);
}

export function parseLandingPageHtml(html: string, url: string): LandingPageSnapshot {
  const $ = cheerio.load(html);

  const extractedTitle = collapseWhitespace($("title").first().text()) || "(no <title>)";
  const metaDescription =
    collapseWhitespace($("meta[name='description']").attr("content") ?? "") ||
    collapseWhitespace($("meta[property='og:description']").attr("content") ?? "");

  stripNoise($);

  // Headline: first h1, fall back to first h2, then og:title.
  const h1 = collapseWhitespace($("h1").first().text());
  const h2 = collapseWhitespace($("h2").first().text());
  const ogTitle = collapseWhitespace($("meta[property='og:title']").attr("content") ?? "");
  const extractedHeadline = h1 || h2 || ogTitle || "(no clear headline found)";

  // Above-the-fold approximation.
  let heroText = "";
  for (const sel of HERO_SELECTORS) {
    const el = $(sel).first();
    if (el.length) {
      heroText = collapseWhitespace(el.text());
      if (heroText.length > 40) break;
    }
  }
  const ctas = findCtaText($);
  const aboveFoldText = [heroText.slice(0, 1200), ctas.length ? `CTA buttons/links seen: ${ctas.join(" | ")}` : ""]
    .filter(Boolean)
    .join("\n\n");

  // Full-page text for offer / proof / objection checks, which often live
  // further down the page than the hero.
  const bodyText = collapseWhitespace($("body").text());
  const fullTextExcerpt = bodyText.slice(0, MAX_FULL_TEXT_CHARS);

  const wordCount = bodyText.split(/\s+/).filter(Boolean).length;

  let extractionWarning: string | null = null;
  if (wordCount < 60) {
    extractionWarning =
      "Extracted text is very short (<60 words). This page is likely client-rendered (React/Vue SPA) and served little content in the initial HTML. The analysis below may be unreliable — consider using 'Paste content instead' with the rendered page text, or view page source to confirm.";
  }

  return {
    url,
    extractedTitle,
    extractedHeadline,
    metaDescription: metaDescription || "(none)",
    aboveFoldText: aboveFoldText || "(couldn't isolate a hero section)",
    fullTextExcerpt,
    screenshotBase64: null,
    wordCount,
    extractionWarning,
  };
}

// Builds a LandingPageSnapshot from manually pasted text, for the fallback
// input mode (auth-gated pages, aggressive bot blocking, SPA shells, or a
// reviewer who'd rather not depend on live network access at all).
export function snapshotFromPastedText(pastedText: string, url: string): LandingPageSnapshot {
  const clean = collapseWhitespace(pastedText);
  const lines = pastedText
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  return {
    url: url || "(pasted content, no URL provided)",
    extractedTitle: lines[0]?.slice(0, 120) ?? "(pasted content)",
    extractedHeadline: lines[0]?.slice(0, 200) ?? "(pasted content)",
    metaDescription: "(none — manually pasted content)",
    aboveFoldText: clean.slice(0, 1200),
    fullTextExcerpt: clean.slice(0, MAX_FULL_TEXT_CHARS),
    screenshotBase64: null,
    wordCount: clean.split(/\s+/).filter(Boolean).length,
    extractionWarning: null,
  };
}
