/**
 * Mastra tool: Next.js RSC Flight payload scraper.
 * Used for opcquan.com and any site that ships a single RSC-escaped string.
 * Pairs with the batch Orchestrator.
 */
import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import { fetchFlight as fetchFlightImpl, type FlightConfig } from "@/lib/agent/tools/fetch-flight";

export type { FlightConfig };
export { fetchFlightImpl as fetchFlight };

export const fetchFlightTool = createTool({
  id: "fetch_flight",
  description:
    "Scrape a Next.js RSC Flight payload: unescape the whole HTML, locate a JSON array by top-level key, map fields to items. Use for opcquan.com / any RSC-only site.",
  inputSchema: z.object({
    url: z.string().url(),
    dataKey: z.string().describe("Top-level JSON key holding the items array"),
    baseUrl: z.string().url().optional(),
    maxItems: z.number().int().min(1).max(200).default(50),
    title: z.string().describe("Field name for title"),
    summary: z.string().optional(),
    image: z.string().optional(),
    author: z.string().optional(),
    urlField: z.string().optional().describe("If set, item[field] is the absolute URL"),
    urlPrefix: z.string().optional().describe("Otherwise URL = baseUrl + prefix + item[urlPathField]"),
    urlPathField: z.string().optional(),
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
      }),
    ),
    count: z.number(),
  }),
  execute: async (context) => {
    const cfg: FlightConfig = {
      url: context.url,
      dataKey: context.dataKey,
      baseUrl: context.baseUrl,
      maxItems: context.maxItems,
      mapping: {
        title: context.title,
        summary: context.summary,
        image: context.image,
        author: context.author,
        urlField: context.urlField,
        urlPrefix: context.urlPrefix,
        urlPathField: context.urlPathField,
      },
    };
    const items = await fetchFlightImpl(cfg);
    return {
      items: items.map((i) => ({
        title: i.title,
        url: i.url,
        summary: i.summary,
        excerpt: i.excerpt,
        image: i.image,
        author: i.author,
      })),
      count: items.length,
    };
  },
});
