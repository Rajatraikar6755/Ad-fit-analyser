import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { fetchLandingPage, snapshotFromPastedText } from "@/lib/scrape";
import { captureAboveFoldScreenshot } from "@/lib/screenshot";
import { analyzeAllAds, clusterAds } from "@/lib/anthropic";
import type { AnalysisResponse } from "@/lib/types";

export const maxDuration = 60; // ad analysis fans out several LLM calls; give it room

const adSchema = z.object({
  id: z.string(),
  text: z.string().max(4000).default(""),
  imageBase64: z.string().max(8_000_000).optional(), // ~6MB decoded ceiling
  imageMediaType: z.string().optional(),
});

const requestSchema = z
  .object({
    landingPageUrl: z.string().url().optional(),
    pastedPageContent: z.string().max(20_000).optional(),
    captureScreenshot: z.boolean().default(false),
    ads: z.array(adSchema).min(1, "At least one ad is required").max(8, "Max 8 ads per run"),
  })
  .refine((v) => v.landingPageUrl || v.pastedPageContent, {
    message: "Provide either a landing page URL or pasted page content.",
  });

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request.", detail: parsed.error.issues.map((i) => i.message).join("; ") },
      { status: 400 }
    );
  }
  const { landingPageUrl, pastedPageContent, captureScreenshot, ads } = parsed.data;

  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json(
      {
        error: "Server is missing ANTHROPIC_API_KEY.",
        detail: "Copy .env.example to .env.local, add your key, and restart the dev server.",
      },
      { status: 500 }
    );
  }

  try {
    // 1. Landing page content — either fetched live or supplied manually.
    let landingPage = pastedPageContent
      ? snapshotFromPastedText(pastedPageContent, landingPageUrl ?? "")
      : await fetchLandingPage(landingPageUrl!);

    // 2. Optional real above-the-fold screenshot for the vision-grounded
    // continuity check. Best-effort: never fails the whole request.
    if (captureScreenshot && landingPageUrl) {
      const shot = await captureAboveFoldScreenshot(landingPageUrl);
      if (shot) landingPage = { ...landingPage, screenshotBase64: shot };
    }

    // 3. Per-ad analysis, fanned out concurrently.
    const adReports = await analyzeAllAds(ads, landingPage);

    // 4. Cross-ad angle clustering — only meaningful for 2+ ads.
    const clusters = await clusterAds(adReports);

    const payload: AnalysisResponse = { landingPage, ads: adReports, clusters: clusters.length ? clusters : null };
    return NextResponse.json(payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error during analysis.";
    return NextResponse.json({ error: "Analysis failed.", detail: message }, { status: 502 });
  }
}
