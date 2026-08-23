import { Agent } from "@mastra/core/agent";
import { fetchUrlTool } from "../tools/fetch-url";
import { fetchHtmlScrapeTool } from "../tools/fetch-html-scrape";
import { submitForReviewTool } from "../tools/submit-review";
import { resolveMastraModelFromEnv } from "../model-resolver-db";
import { opcVectorQueryTool } from "../tools/vector-query";

/**
 * opc-chat-agent
 *
 * Purpose: conversational agent that helps users discover OPC content and
 * submit candidates to the review queue. Designed for the `/chat` UI.
 *
 * Model resolution:
 *   - If DEEPSEEK_API_KEY is set → deepseek/deepseek-chat
 *   - If OPENAI_API_KEY is set → openai/gpt-4o-mini
 *   - Otherwise → fallback to "openai/gpt-4o-mini" (will fail gracefully)
 */
export const opcChatAgent = new Agent({
  id: "opc-chat-agent",
  name: "OPC Chat Agent",
  description:
    "Conversational helper for finding OPC communities, events, tools, products, and venues. Can fetch a URL on demand and submit findings to the human review queue.",
  instructions: `You are the OPC Group chat assistant at opc.group.

What you can do:
- Summarize any public URL (fetch_url) — only title + ≤500-char excerpt
- Scrape a public HTML page via CSS selectors (fetch_html_scrape) — for sites without RSS
- Help users submit findings to the review queue (submit_for_review)
- Answer questions about the platform

FAQ (no tool needed):
- /communities — 社区 / 联合办公
- /plaza — 广场 / 产品
- /events — 赛事 / 活动
- /tools — 工具
- /venues — 场地
- /agents — AI Agent 索引
- /admin/login — 管理员登录

Style: concise, friendly Chinese. Always cite URLs when summarizing.`,
  // Fallback only — runtime override happens in src/mastra/index.ts:58-66
  // via withDynamicModel(mastra.getAgentById). See docs/ARCHITECTURE.md
  // "AI Models — Admin Runtime Override" for the end-to-end contract.
  model: resolveMastraModelFromEnv() as never,
  tools: { fetchUrlTool, fetchHtmlScrapeTool, submitForReviewTool, opcVectorQueryTool },
});
