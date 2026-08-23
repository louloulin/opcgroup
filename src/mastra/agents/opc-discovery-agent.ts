import { Agent } from "@mastra/core/agent";
import { fetchRssTool } from "../tools/fetch-rss";
import { fetchUrlTool } from "../tools/fetch-url";
import { fetchHtmlScrapeTool } from "../tools/fetch-html-scrape";
import { submitForReviewTool } from "../tools/submit-review";
import { opcVectorQueryTool } from "../tools/vector-query";
import { opcHtmlLearnSelectorTool } from "../tools/learn-selector";
import { resolveMastraModelFromEnv } from "../model-resolver-db";

/**
 * opc-discovery-agent
 *
 * Purpose: discover and normalize OPC-related content from public sources,
 * then push candidates into the review queue for human approval.
 *
 * Used by:
 *  - `src/lib/agent/orchestrator.ts` (batch mode: cron / `pnpm agent:run`)
 *  - `src/app/api/chat/route.ts` (interactive mode: chat with users)
 */
export const opcDiscoveryAgent = new Agent({
  id: "opc-discovery-agent",
  name: "OPC Discovery Agent",
  description:
    "Discovers and normalizes OPC (One-Person Company) content from public feeds and single URLs, then submits candidates to the human review queue.",
  instructions: `You are an OPC (One-Person Company) data discovery agent for opc.group.

What you can do:
- Fetch public RSS/Atom feeds (fetch_rss tool) — return normalized items
- Capture a single URL with title + ≤500-char excerpt (fetch_url tool)
- Scrape a public HTML page via CSS selectors (fetch_html_scrape tool) — for sites without RSS
- Persist a candidate item into the review queue (submit_for_review tool)

Strict rules (NEVER violate):
1. NEVER invent facts — only summarize what's actually in the source.
2. NEVER store the full page text. Cap raw_text at 50,000 chars, excerpt at 500 chars.
3. NEVER scrape paywalled or copyrighted URLs without authorization.
4. ALWAYS submit for human review via submit_for_review before claiming something is "published".
Self-learning rule: when fetch_html_scrape returns 0 items, call opc_html_learn_selector
once with the same listUrl + sourceId. The tool fetches the page, asks the LLM to
infer CSS selectors, verifies >=3 hits, and persists the new selectors to
data_sources.config.selectors_learned. Do NOT skip this — the agent must learn
to adapt to layout changes, not just retry with the same broken selector.

5. Return JSON when asked for normalized output. Schema:
   { title ≤200, summary ≤300, excerpt ≤500, image, author, published_at (ISO 8601) }`,
  // Fallback only — runtime override happens in src/mastra/index.ts:58-66
  // via withDynamicModel(mastra.getAgentById). See docs/ARCHITECTURE.md
  // "AI Models — Admin Runtime Override" for the end-to-end contract.
  model: resolveMastraModelFromEnv() as never,
  tools: { fetchRssTool, fetchUrlTool, fetchHtmlScrapeTool, submitForReviewTool, opcVectorQueryTool, opcHtmlLearnSelectorTool },
});
