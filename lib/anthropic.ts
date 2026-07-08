import Anthropic from "@anthropic-ai/sdk";
import { ANALYST_SYSTEM_PROMPT, CLUSTER_SYSTEM_PROMPT, AD_ANALYSIS_TOOL, CLUSTER_TOOL } from "./prompts";
import type { AdAnalysisReport, AdInput, ClusterSuggestion, LandingPageSnapshot } from "./types";

// Model choice: Sonnet is the default because this task is judgment-heavy
// (reading tone/framing, not just extraction) but runs per-ad, often in
// parallel batches — Opus would be overkill on cost/latency for the
// marginal quality gain here, and Haiku tends to under-reason on the
// "severity" judgment calls. Swap ANALYSIS_MODEL to taste; both alternates
// are wired through the same call site.
const ANALYSIS_MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5";
const MAX_TOKENS = 2000;

function getClient(): Anthropic {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error(
      "ANTHROPIC_API_KEY is not set. Copy .env.example to .env.local and add your key."
    );
  }
  return new Anthropic({ apiKey });
}

function isFreeModel(): boolean {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  return !!(apiKey && apiKey.startsWith("fe_oa_"));
}

async function callFreeModelOpenAI(options: {
  model: string;
  max_tokens: number;
  system: string;
  tools: any[];
  tool_choice: { type: string; name: string };
  messages: any[];
}) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const baseURL = "https://api.freemodel.dev/v1/chat/completions";

  // Translate messages to OpenAI format
  const openAiMessages = [
    { role: "system", content: options.system },
    ...options.messages.map((m: any) => {
      let content = m.content;
      if (Array.isArray(content)) {
        content = content.map((c: any) => {
          if (c.type === "image") {
            return {
              type: "image_url",
              image_url: {
                url: `data:${c.source.media_type};base64,${c.source.data}`
              }
            };
          }
          return c;
        });
      }
      return { role: m.role, content };
    })
  ];

  // Translate tools to OpenAI format
  const openAiTools = options.tools.map((t: any) => ({
    type: "function",
    function: {
      name: t.name,
      description: t.description,
      parameters: t.input_schema
    }
  }));

  const payload = {
    model: options.model === "claude-sonnet-5" ? "claude-3-5-sonnet-latest" : options.model,
    messages: openAiMessages,
    tools: openAiTools,
    tool_choice: {
      type: "function",
      function: { name: options.tool_choice.name }
    },
    max_tokens: options.max_tokens
  };

  const response = await fetch(baseURL, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`FreeModel API request failed: Status ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  const choice = data.choices?.[0];
  const toolCall = choice?.message?.tool_calls?.[0];
  
  if (!toolCall) {
    throw new Error("FreeModel did not return a structured tool call.");
  }

  return {
    content: [
      {
        type: "tool_use" as const,
        id: toolCall.id || "1",
        name: toolCall.function.name,
        input: JSON.parse(toolCall.function.arguments)
      }
    ]
  };
}

function buildAdContentBlocks(ad: AdInput): Anthropic.ContentBlockParam[] {
  const blocks: Anthropic.ContentBlockParam[] = [];
  if (ad.imageBase64 && ad.imageMediaType) {
    blocks.push({
      type: "image",
      source: {
        type: "base64",
        media_type: ad.imageMediaType as "image/png" | "image/jpeg" | "image/webp" | "image/gif",
        data: ad.imageBase64,
      },
    });
  }
  const textPart = ad.text.trim()
    ? `AD COPY (as pasted by the advertiser):\n"""\n${ad.text.trim()}\n"""`
    : "No ad copy text was provided — read all ad content directly from the screenshot above.";
  blocks.push({ type: "text", text: textPart });
  return blocks;
}

function buildLandingPageBlock(page: LandingPageSnapshot): Anthropic.ContentBlockParam[] {
  const blocks: Anthropic.ContentBlockParam[] = [];
  if (page.screenshotBase64) {
    blocks.push({
      type: "image",
      source: { type: "base64", media_type: "image/png", data: page.screenshotBase64 },
    });
    blocks.push({
      type: "text",
      text: "The image above is a real screenshot of the landing page's above-the-fold viewport (1280x800, no scrolling) — use it as ground truth for the aboveFoldContinuity dimension specifically.",
    });
  }
  blocks.push({
    type: "text",
    text: `LANDING PAGE (${page.url})
Title: ${page.extractedTitle}
Main headline: ${page.extractedHeadline}
Meta description: ${page.metaDescription}

--- Above-the-fold text (heuristic extraction) ---
${page.aboveFoldText}

--- Fuller page text (for offer/proof/objection checks that may live below the fold) ---
${page.fullTextExcerpt}${page.extractionWarning ? `\n\n[EXTRACTION WARNING: ${page.extractionWarning}]` : ""}`,
  });
  return blocks;
}

export async function analyzeAd(ad: AdInput, page: LandingPageSnapshot): Promise<AdAnalysisReport> {
  const content: Anthropic.ContentBlockParam[] = [
    { type: "text", text: "=== THE AD ===" },
    ...buildAdContentBlocks(ad),
    { type: "text", text: "\n=== THE LANDING PAGE IT LINKS TO ===" },
    ...buildLandingPageBlock(page),
  ];

  let response: any;
  if (isFreeModel()) {
    response = await callFreeModelOpenAI({
      model: ANALYSIS_MODEL,
      max_tokens: MAX_TOKENS,
      system: ANALYST_SYSTEM_PROMPT,
      tools: [AD_ANALYSIS_TOOL],
      tool_choice: { type: "tool", name: AD_ANALYSIS_TOOL.name },
      messages: [{ role: "user", content }],
    });
  } else {
    const client = getClient();
    response = await client.messages.create({
      model: ANALYSIS_MODEL,
      max_tokens: MAX_TOKENS,
      system: ANALYST_SYSTEM_PROMPT,
      tools: [AD_ANALYSIS_TOOL],
      tool_choice: { type: "tool", name: AD_ANALYSIS_TOOL.name },
      messages: [{ role: "user", content }],
    });
  }

  const toolUse = response.content.find(
    (block: any): block is Anthropic.ToolUseBlock => block.type === "tool_use"
  );
  if (!toolUse) {
    throw new Error(`Claude did not return a structured analysis for ad ${ad.id}.`);
  }

  const parsed = toolUse.input as Omit<AdAnalysisReport, "adId" | "adLabel">;
  return {
    adId: ad.id,
    adLabel: ad.text.trim() ? ad.text.trim().slice(0, 60) : `Ad screenshot ${ad.id}`,
    ...parsed,
  };
}

export async function analyzeAllAds(ads: AdInput[], page: LandingPageSnapshot): Promise<AdAnalysisReport[]> {
  // Independent per ad, so run concurrently — the whole point of keeping
  // clustering as a separate second pass is that this step stays
  // embarrassingly parallel regardless of how many ads come in.
  return Promise.all(ads.map((ad) => analyzeAd(ad, page)));
}

export async function clusterAds(reports: AdAnalysisReport[]): Promise<ClusterSuggestion[]> {
  if (reports.length < 2) return [];

  const summary = reports
    .map(
      (r) =>
        `Ad ID: ${r.adId}\nAngle (as labeled per-ad): ${r.angle}\nSummary: ${r.adSummary}\nOverall fit: ${r.overallFitScore}/100\nTop risks: ${r.topRisks.join("; ")}\nDimension gaps:\n${r.dimensions
          .filter((d) => d.severity !== "none")
          .map((d) => `  - [${d.severity}] ${d.dimension}: ${d.gap}`)
          .join("\n")}`
    )
    .join("\n\n---\n\n");

  let response: any;
  if (isFreeModel()) {
    response = await callFreeModelOpenAI({
      model: ANALYSIS_MODEL,
      max_tokens: MAX_TOKENS,
      system: CLUSTER_SYSTEM_PROMPT,
      tools: [CLUSTER_TOOL],
      tool_choice: { type: "tool", name: CLUSTER_TOOL.name },
      messages: [
        {
          role: "user",
          content: `Here are the per-ad analyses for ${reports.length} ads pointing at the same landing page:\n\n${summary}`,
        },
      ],
    });
  } else {
    const client = getClient();
    response = await client.messages.create({
      model: ANALYSIS_MODEL,
      max_tokens: MAX_TOKENS,
      system: CLUSTER_SYSTEM_PROMPT,
      tools: [CLUSTER_TOOL],
      tool_choice: { type: "tool", name: CLUSTER_TOOL.name },
      messages: [
        {
          role: "user",
          content: `Here are the per-ad analyses for ${reports.length} ads pointing at the same landing page:\n\n${summary}`,
        },
      ],
    });
  }

  const toolUse = response.content.find(
    (block: any): block is Anthropic.ToolUseBlock => block.type === "tool_use"
  );
  if (!toolUse) throw new Error("Claude did not return structured clusters.");

  const parsed = toolUse.input as { clusters: ClusterSuggestion[] };
  return parsed.clusters;
}
