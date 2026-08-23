import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import { fetchHtmlScrape, type ScrapeConfig } from "@/lib/agent/tools/fetch-html-scrape";

/**
 * Mastra tool: 通用 HTML 抓取（cheerio-based, config-driven）
 *
 * 用于：opcquan.com / 其他无 RSS 的页面（GitHub Trending、wepublic、活动行等）
 */
export const fetchHtmlScrapeTool = createTool({
  id: "fetch_html_scrape",
  description:
    "Scrape a public HTML page using cheerio + CSS selectors. Returns up to maxItems normalized items. Use this when a site has no RSS feed.",
  inputSchema: z.object({
    listUrl: z.string().url(),
    itemSelector: z.string().describe("CSS selector for each item element"),
    titleSelector: z.string().optional(),
    urlSelector: z.string().optional(),
    descSelector: z.string().optional(),
    imageSelector: z.string().optional(),
    authorSelector: z.string().optional(),
    dateSelector: z.string().optional(),
    maxItems: z.number().int().min(1).max(100).default(20),
    detailBodySelector: z.string().optional(),
    detailImageSelector: z.string().optional(),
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
      }),
    ),
    count: z.number(),
  }),
  execute: async (context) => {
    const cfg: ScrapeConfig = {
      listUrl: context.listUrl,
      itemSelector: context.itemSelector,
      titleSelector: context.titleSelector,
      urlSelector: context.urlSelector,
      descSelector: context.descSelector,
      imageSelector: context.imageSelector,
      authorSelector: context.authorSelector,
      dateSelector: context.dateSelector,
      maxItems: context.maxItems,
      detail: {
        bodySelector: context.detailBodySelector,
        imageSelector: context.detailImageSelector,
      },
    };
    const items = await fetchHtmlScrape(cfg);
    return {
      items: items.map((i) => ({
        title: i.title,
        url: i.url,
        summary: i.summary,
        excerpt: i.excerpt,
        image: i.image,
        author: i.author,
        published_at: i.published_at,
      })),
      count: items.length,
    };
  },
});

// Re-export the underlying function + types so the Orchestrator and the
// Mastra tool share a single path.
export { fetchHtmlScrape } from "@/lib/agent/tools/fetch-html-scrape";
export type { ScrapeConfig } from "@/lib/agent/tools/fetch-html-scrape";
