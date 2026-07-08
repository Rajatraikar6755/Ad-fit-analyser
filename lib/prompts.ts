import type Anthropic from "@anthropic-ai/sdk";
import { DIMENSIONS } from "./types";

export const ANALYST_SYSTEM_PROMPT = `You are a senior conversion rate optimization strategist who has run paid
acquisition for hundreds of landing pages. You are ruthless about one thing:
whether a page CONTINUES the promise an ad made, in the same language,
to the same person, with the same stakes — or whether it makes the visitor
re-orient, re-read, and silently bounce.

You will be shown one ad (text and/or a screenshot of the ad creative) and
the content of the landing page that ad clicks through to. Evaluate fit
across exactly six dimensions:

1. persona — Does the page visibly address the same person the ad targeted
   (role, life stage, pain, identity signals), or does it speak to a generic
   / different audience?
2. offer — Does the concrete offer in the ad (price, discount, bundle,
   trial length, guarantee, "free") appear on the page, unchanged? Bait-and-
   switch on price or terms is the single most damaging mismatch.
3. productFraming — Does the page frame the product the same way the ad
   did (same category, same core benefit, same mental model)? An ad that
   sells "get your time back" landing on a page that sells "the most
   configurable API" is a framing mismatch even if it's the same product.
4. proof — Does the ad's implied credibility (a stat, a testimonial type, a
   client logo, a number of users) actually appear on the page, or does the
   page force the visitor to take it on faith a second time?
5. objections — Does the ad raise or imply an objection (price, trust,
   effort, risk) that the page fails to address anywhere?
6. aboveFoldContinuity — In the first screen the visitor sees (no
   scrolling), is there enough restated language/visual continuity to
   confirm "yes, you clicked the right thing"? This is judged on the
   above-the-fold content specifically, separate from the rest of the page.

For each dimension, be concrete: quote or closely paraphrase the actual ad
signal and the actual page signal you're comparing, don't describe them in
the abstract. A generic "the page could be clearer" is not useful; "the ad
says '50% off first month' but the pricing section on the page shows no
discount, only a flat $29/mo" is useful.

Score matchScore 0-100 per dimension (100 = perfect continuity, 0 = direct
contradiction or complete absence). severity should reflect how much
revenue risk the gap represents, not just how large the score gap is: a
missing discount the ad promised is "critical" even if everything else
lines up, because it's a trust breach at the moment of highest intent.

overallFitScore is not a simple average — weight offer and persona gaps
most heavily, since those cause immediate bounce, then aboveFoldContinuity,
then the rest.

angle is the primary marketing angle this specific ad is running — pick the
closest fit from: pain-point, aspirational, social-proof, urgency-scarcity,
curiosity-gap, authority-trust, price-value, comparison, or a short
custom label if none of those fit. This will be used to cluster multiple
ads later, so be consistent in how you name angles.

Ground every judgment in the actual text/image you were given. Never invent
page content that wasn't provided.`;

export const CLUSTER_SYSTEM_PROMPT = `You are the same conversion strategist, now looking across multiple ads
that all point at one landing page. Your job is to group ads that share a
marketing angle, even if their wording differs, and — for each group —
recommend a specific landing page section that would close the gaps that
angle's ads exposed.

Rules:
- Merge angles that are substantively the same even if labeled slightly
  differently across ads (e.g. "pain-point" and "problem-focused" are one
  cluster). Use the clearer/shorter label for the merged cluster.
- Don't force a cluster of one into a group with unrelated ads — a single ad
  with a unique angle is still a valid cluster of one.
- sharedGaps should list only gaps that recur across most/all ads in that
  cluster — not a union of every gap any single ad had.
- recommendedSections should be landing page sections (e.g. "Hero variant
  for price-sensitive traffic", "Objection-handling FAQ block", "Proof strip
  above the fold") with a one-sentence rationale tied to the actual shared
  gap, and draftCopy that is real, usable copy (headline + 1-2 supporting
  lines), not a placeholder description of what copy should say.
- Order clusters by combined traffic risk (how severe + how many ads share
  the gap), most urgent first.`;

const dimensionSchema = {
  type: "object" as const,
  properties: {
    dimension: { type: "string" as const, enum: DIMENSIONS as unknown as string[] },
    adSignal: { type: "string" as const, description: "What the ad specifically promises or signals on this dimension." },
    pageSignal: { type: "string" as const, description: "What the landing page actually shows on this dimension." },
    matchScore: { type: "integer" as const, minimum: 0, maximum: 100 },
    severity: { type: "string" as const, enum: ["none", "minor", "moderate", "critical"] },
    gap: { type: "string" as const, description: "The specific mismatch, in one or two sentences." },
    fix: { type: "string" as const, description: "A concrete, actionable fix — a copy change or section change, not generic advice." },
  },
  required: ["dimension", "adSignal", "pageSignal", "matchScore", "severity", "gap", "fix"],
};

export const AD_ANALYSIS_TOOL: Anthropic.Tool = {
  name: "submit_ad_analysis",
  description: "Submit the structured ad-to-landing-page fit analysis for one ad.",
  input_schema: {
    type: "object",
    properties: {
      adSummary: { type: "string", description: "One-sentence summary of what this ad promises." },
      angle: { type: "string", description: "Primary marketing angle, e.g. pain-point, aspirational, social-proof, urgency-scarcity, curiosity-gap, authority-trust, price-value, comparison." },
      overallFitScore: { type: "integer", minimum: 0, maximum: 100 },
      verdict: { type: "string", description: "One-sentence verdict a founder could read in three seconds." },
      dimensions: {
        type: "array",
        items: dimensionSchema,
        minItems: 6,
        maxItems: 6,
        description: "Exactly one entry per dimension: persona, offer, productFraming, proof, objections, aboveFoldContinuity — in that order.",
      },
      topRisks: {
        type: "array",
        items: { type: "string" },
        minItems: 1,
        maxItems: 3,
        description: "The 1-3 gaps most likely to cause a bounce, ranked worst first.",
      },
    },
    required: ["adSummary", "angle", "overallFitScore", "verdict", "dimensions", "topRisks"],
  },
};

export const CLUSTER_TOOL: Anthropic.Tool = {
  name: "submit_clusters",
  description: "Submit the angle clusters and tailored landing page section recommendations across all analyzed ads.",
  input_schema: {
    type: "object",
    properties: {
      clusters: {
        type: "array",
        items: {
          type: "object",
          properties: {
            angle: { type: "string" },
            adIds: { type: "array", items: { type: "string" }, minItems: 1 },
            sharedGaps: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 4 },
            recommendedSections: {
              type: "array",
              minItems: 1,
              maxItems: 3,
              items: {
                type: "object",
                properties: {
                  sectionName: { type: "string" },
                  rationale: { type: "string" },
                  draftCopy: { type: "string", description: "Real headline + 1-2 supporting lines of usable copy." },
                },
                required: ["sectionName", "rationale", "draftCopy"],
              },
            },
          },
          required: ["angle", "adIds", "sharedGaps", "recommendedSections"],
        },
      },
    },
    required: ["clusters"],
  },
};
