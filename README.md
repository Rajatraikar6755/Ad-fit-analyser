# Ad → Landing Page Fit Analyzer

Paste one or more ads (text and/or a screenshot) and the landing page they click
through to. Get a structured mismatch report across six dimensions — **persona,
offer, product framing, proof, objections, and above-the-fold continuity** —
plus, if you give it more than one ad, clustering by marketing angle with
tailored landing page section suggestions per cluster.

Built with Next.js 15 (App Router, TypeScript), Tailwind, and the Claude API.

## Quick start

```bash
npm install
cp .env.example .env.local   # add your ANTHROPIC_API_KEY
npm run dev
```

Open http://localhost:3000, click **Load an example** to see a full report
without needing a live URL, or paste your own ad(s) + landing page.

Optional — real above-the-fold screenshots (see below):
```bash
npx playwright install chromium
```

## Architecture

```
app/page.tsx            client UI: input form + results rendering
app/api/analyze/route.ts   single POST endpoint, orchestrates the whole run
lib/scrape.ts            fetch + cheerio text extraction, manual-paste fallback
lib/screenshot.ts        optional Playwright above-the-fold screenshot
lib/prompts.ts           system prompts + Claude tool-use JSON schemas
lib/anthropic.ts         Claude API calls: per-ad analysis, cross-ad clustering
lib/types.ts             the report schema — single source of truth
components/              presentational, mostly stateless
```

One route (`POST /api/analyze`) does four things in sequence:

1. **Get the landing page.** Fetch the URL server-side (avoids CORS, lets us
   send a real browser UA) and extract title/headline/meta/above-fold text/
   body text with `cheerio`. If fetching fails or the page is behind auth,
   the UI has a **"Paste content instead"** toggle that skips fetching
   entirely and analyzes pasted text.
2. **Optionally screenshot the fold.** If requested, `lib/screenshot.ts`
   launches headless Chromium via Playwright, sets a 1280×800 viewport, and
   captures a real screenshot for the `aboveFoldContinuity` dimension. This
   is wrapped in try/catch and silently degrades to the text heuristic if
   Playwright/Chromium isn't installed — the rest of the app never knows or
   cares.
3. **Analyze each ad against the page**, concurrently (`Promise.all`). Each
   call sends the ad (text and/or image) plus the landing page content to
   Claude, forced through a tool-use schema so the response is always valid
   structured JSON — no prompt-and-pray JSON parsing.
4. **Cluster by angle**, one more Claude call, only if 2+ ads were submitted.
   It receives the per-ad summaries (not the raw ad/page text again) and
   groups by marketing angle, merging near-duplicate labels and proposing
   real draft copy for landing page sections that would close each
   cluster's shared gaps.

## How the model is used (the part that actually matters)

**Forced tool use, not "respond in JSON."** Every Claude call passes a JSON
Schema via `tools` and sets `tool_choice` to force that specific tool. The
response's `tool_use` block gives back an already-parsed object — there's no
regex-stripping-markdown-fences step anywhere in this codebase, which is the
usual source of flaky structured-output pipelines.

**Multimodal input goes straight to the reasoning call, not through a
separate OCR step.** If you upload an ad screenshot, the image is attached
directly to the same message that does the fit analysis, rather than doing
"extract text from image" as a first pass. This matters because ad
screenshots often carry signal that isn't in the copy — a testimonial
graphic, a price crossed out, a trust badge — and a model reasoning over the
raw image catches that; an OCR-then-analyze pipeline throws it away.

**Two extraction strategies for one dimension, on purpose.** Five of the six
dimensions (offer, persona, framing, proof, objections) are checked against
the *full page text*, because that content can legitimately live anywhere on
the page. `aboveFoldContinuity` is checked differently: it's the one
dimension where DOM order is a bad proxy for what a visitor actually sees in
the first screen, so it gets its own real screenshot when available, with a
text heuristic (largest early heading + first CTA text) as a documented
fallback rather than a silent one — the report tells you which mode was
used.

**Clustering is a second, cheaper pass over summaries — not one giant
prompt.** Analyzing 8 ads and then clustering them in a single mega-call
would mean re-sending all 8 ads' full text/images every time, and makes the
per-ad step block on the slowest possible prompt. Splitting it: per-ad calls
stay small, fast, and parallel; the clustering call only needs the distilled
per-ad output (angle, summary, top risks, dimension gaps), which is a much
smaller and more reliable clustering input than raw ad copy anyway.

**Model choice:** defaults to `claude-sonnet-5` — this task is judgment-heavy
(reading tone and framing, not pure extraction) but runs several calls per
request, so Opus-tier cost/latency isn't justified for the quality delta.
`ANTHROPIC_MODEL` in `.env` swaps it; `claude-haiku-4-5` for cheaper/faster,
`claude-opus-4-8` if you want maximum reasoning on ambiguous framing calls.

## Product decisions worth calling out

- **"Paste content instead" fallback.** A large fraction of real landing
  pages are client-rendered SPAs that serve a near-empty shell to a
  server-side `fetch`. Rather than silently producing a garbage report, the
  extractor flags pages under 60 extracted words with a visible warning and
  the UI offers a one-click way to paste the rendered text/HTML instead.
- **Severity, not just a score.** A dimension can have a mediocre numeric
  score but low severity (small wording drift) or a high score with one
  critical severity flag (e.g. everything lines up except the price, which
  is the one thing that kills trust). The report tracks both, and
  `overallFitScore` is explicitly *not* a plain average — offer and persona
  gaps are weighted heaviest because they're what actually causes bounces.
- **The "seam" as the one visual signature.** Rather than a generic
  side-by-side diff, each dimension row renders the ad's signal and the
  page's signal joined by a vertical seam whose integrity (solid → torn,
  width scaling with severity) *is* the mismatch — the one place this UI
  spends its design budget, everything else stays quiet and functional.

## Known limitations / what I'd do with more time

- **Screenshot capture is best-effort, not production-hardened.** Playwright
  works great locally; shipping this to serverless (Vercel) would need
  `@sparticuz/chromium` + `playwright-core` instead of full `playwright`, or
  a dedicated screenshot service (Browserless, ScreenshotOne). The code is
  already isolated in `lib/screenshot.ts` specifically so that swap is
  contained to one file.
- **No persistence.** Every run is stateless by design (nothing pasted is
  stored) — reasonable for a v1, but a real tool would let you save reports,
  diff a page against itself over time as it's edited, and track whether a
  suggested fix actually shipped.
- **Clustering angle taxonomy is model-judged, not fixed.** It's seeded with
  eight common angles in the prompt but can invent new labels. That's the
  right call for diverse ad sets, but at scale (dozens of ads) you'd want to
  post-process/canonicalize labels rather than trust the model's naming
  consistency across a very large batch.
- **Single-page only.** Doesn't currently crawl beyond the URL given (e.g.
  won't follow a "Pricing" link if the offer details live there instead of
  the landing page itself) — the manual-paste fallback is the current
  workaround for that case.
- **No eval set.** For a real ship, I'd want a small labeled set of known
  good/bad ad-page pairs to sanity-check that severity judgments are
  consistent run-to-run, since this is inherently a subjective grading task.
