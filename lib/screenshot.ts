/**
 * Above-the-fold continuity is the one dimension where DOM text extraction
 * is a genuinely weak proxy: the fold is a *rendered viewport* concept
 * (layout, hero image, whether the CTA is visible without scrolling), not a
 * DOM-order concept. A page can bury its real hero in JS-injected markup
 * that cheerio never sees, or have the H1 in the DOM but visually below the
 * fold on a real screen.
 *
 * Where a browser is available, we capture a real 1280x800 viewport
 * screenshot and hand it to Claude's vision input for that one dimension.
 * Where it isn't (e.g. no `playwright install chromium` has been run, or
 * we're on a serverless target without a bundled browser), we fall back to
 * the text heuristic in scrape.ts. Every caller must treat this as optional.
 */
export async function captureAboveFoldScreenshot(url: string): Promise<string | null> {
  try {
    // Dynamic import so a missing/unbuilt playwright install never breaks
    // the rest of the app — this file is the only place that touches it.
    const { chromium } = await import("playwright");
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      await page.goto(url, { waitUntil: "networkidle", timeout: 15_000 });
      const buffer = await page.screenshot({ type: "png" });
      return buffer.toString("base64");
    } finally {
      await browser.close();
    }
  } catch (err) {
    console.warn(
      "[screenshot] Skipping visual fold capture — falling back to text heuristic.",
      err instanceof Error ? err.message : err
    );
    return null;
  }
}
