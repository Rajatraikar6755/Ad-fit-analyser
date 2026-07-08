// The six dimensions the brief asks us to evaluate. Kept as a const tuple
// (not just a union) so both the UI and the tool schema can iterate over it
// and stay in sync with a single source of truth.
export const DIMENSIONS = [
  "persona",
  "offer",
  "productFraming",
  "proof",
  "objections",
  "aboveFoldContinuity",
] as const;

export type Dimension = (typeof DIMENSIONS)[number];

export const DIMENSION_LABELS: Record<Dimension, string> = {
  persona: "Persona",
  offer: "Offer",
  productFraming: "Product framing",
  proof: "Proof",
  objections: "Objections",
  aboveFoldContinuity: "Above-the-fold continuity",
};

export const DIMENSION_BLURBS: Record<Dimension, string> = {
  persona: "Who the ad talks to vs. who the page talks to",
  offer: "What's promised (price, bundle, guarantee) vs. what's actually offered",
  productFraming: "How the product/category is framed vs. how the page frames it",
  proof: "Evidence the ad implies exists vs. evidence the page actually shows",
  objections: "Doubts the ad creates vs. objections the page addresses",
  aboveFoldContinuity: "Does the first screen confirm the click was correct?",
};

export type Severity = "none" | "minor" | "moderate" | "critical";

export interface DimensionAnalysis {
  dimension: Dimension;
  adSignal: string;
  pageSignal: string;
  matchScore: number; // 0-100, 100 = perfect continuity
  severity: Severity;
  gap: string;
  fix: string;
}

export interface AdInput {
  id: string;
  text: string;
  imageBase64?: string; // screenshot, no data: prefix
  imageMediaType?: string;
}

export interface AdAnalysisReport {
  adId: string;
  adLabel: string;
  adSummary: string;
  angle: string;
  overallFitScore: number;
  verdict: string;
  dimensions: DimensionAnalysis[];
  topRisks: string[];
}

export interface RecommendedSection {
  sectionName: string;
  rationale: string;
  draftCopy: string;
}

export interface ClusterSuggestion {
  angle: string;
  adIds: string[];
  sharedGaps: string[];
  recommendedSections: RecommendedSection[];
}

export interface LandingPageSnapshot {
  url: string;
  extractedTitle: string;
  extractedHeadline: string;
  metaDescription: string;
  aboveFoldText: string;
  fullTextExcerpt: string;
  screenshotBase64: string | null; // populated only if Playwright capture succeeded
  wordCount: number;
  extractionWarning: string | null; // e.g. "page looks JS-rendered, content may be thin"
}

export interface AnalysisResponse {
  landingPage: LandingPageSnapshot;
  ads: AdAnalysisReport[];
  clusters: ClusterSuggestion[] | null;
}

export interface AnalysisErrorPayload {
  error: string;
  detail?: string;
}
