import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import Parser from "rss-parser";
import { truncate, MAX_RAW_TEXT_CHARS, MAX_EXCERPT_CHARS } from "@/lib/agent/limits";

/**
 * Mastra Tool: fetch_rss
 *
 * Used by both the batch Orchestrator (cron / CLI) and the chat agent.
 * Respects the same limits as the legacy fetcher: 50KB raw_text, 500-char excerpt.
 */
export const fetchRssTool = createTool({
  id: "fetch_rss",
  description:
    "Fetch and parse a public RSS / Atom feed. Returns normalized items with title, url, summary, excerpt, author, published_at, raw_text (≤50KB). NEVER call on paywalled / copyrighted URLs without authorization.",
  inputSchema: z.object({
    url: z.string().url().describe("Public RSS / Atom feed URL"),
    maxItems: z.number().int().min(1).max(200).default(20),
  }),
  outputSchema: z.object({
    items: z.array(
      z.object({
        title: z.string(),
        url: z.string(),
        summary: z.string().optional(),
        excerpt: z.string().optional(),
        image: z.string().optional(),
        author: z.string().optional(),
        published_at: z.string().optional(),
        raw_text: z.string().optional(),
      }),
    ),
    fetched: z.number(),
    source: z.string(),
  }),
  execute: async (context) => {
    const { url, maxItems } = context;
    const parser = new Parser({ timeout: 10_000 });
    const feed = await parser.parseURL(url);
    const items = (feed.items || []).slice(0, maxItems).map((it) => {
      const sum = truncate((it.contentSnippet || it.summary || "").trim(), 2_000).text;
      const exc = truncate((it.contentSnippet || it.summary || "").trim(), MAX_EXCERPT_CHARS).text;
      const raw = truncate((it.content || "").slice(0, MAX_RAW_TEXT_CHARS), MAX_RAW_TEXT_CHARS);
      return {
        title: (it.title || "").trim().slice(0, 200),
        url: (it.link || "").trim(),
        summary: sum,
        excerpt: exc,
        author: (it.creator || it.author || "").trim() || undefined,
        published_at: it.isoDate || it.pubDate || undefined,
        raw_text: raw.text,
      };
    }).filter((i) => i.title && i.url);
    return { items, fetched: items.length, source: url };
  },
});

// Re-export the underlying function so the Orchestrator (batch cron) can use
// the same path as the LLM-bound Agent. Logic consolidation is a follow-up.
export { fetchRss } from "@/lib/agent/tools/fetch-rss";
