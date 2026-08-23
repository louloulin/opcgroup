import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import * as cheerio from "cheerio";
import { truncate, MAX_RAW_TEXT_CHARS, MAX_EXCERPT_CHARS } from "@/lib/agent/limits";

/**
 * Mastra Tool: fetch_url (URL summary / quote).
 * Honors the copyright-safe constraint: only title + ≤500-char excerpt are stored.
 */
export const fetchUrlTool = createTool({
  id: "fetch_url",
  description:
    "Fetch a single public URL and return ONLY a title + a ≤500-char excerpt + image (if present). NEVER stores the full page text. Use this when you have a specific URL and want a quick summary, not bulk scraping.",
  inputSchema: z.object({
    url: z.string().url(),
  }),
  outputSchema: z.object({
    title: z.string(),
    url: z.string(),
    excerpt: z.string(),
    image: z.string().optional(),
    author: z.string().optional(),
    published_at: z.string().optional(),
  }),
  execute: async (context) => {
    const { url } = context;
    const r = await fetch(url, { headers: { "User-Agent": "OPC-Bot/1.0" }, signal: AbortSignal.timeout(10_000) });
    const html = truncate(await r.text(), MAX_RAW_TEXT_CHARS).text;
    const $ = cheerio.load(html);
    const title =
      $('meta[property="og:title"]').attr("content") ||
      $("title").first().text().trim() ||
      url;
    const excerpt =
      $('meta[property="og:description"]').attr("content") ||
      $('meta[name="description"]').attr("content") ||
      $("article p, main p").first().text().trim() ||
      "";
    const image =
      $('meta[property="og:image"]').attr("content") ||
      $("article img").first().attr("src");
    const author =
      $('meta[name="author"]').attr("content") ||
      $('meta[property="article:author"]').attr("content");
    const published =
      $('meta[property="article:published_time"]').attr("content") ||
      $("time").first().attr("datetime");
    return {
      title: title.slice(0, 200),
      url,
      excerpt: truncate(excerpt, MAX_EXCERPT_CHARS).text,
      image,
      author,
      published_at: published,
    };
  },
});

// Re-export the underlying function (used by Orchestrator).
export { fetchUrl } from "@/lib/agent/tools/fetch-url";
