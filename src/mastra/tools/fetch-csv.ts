/**
 * Mastra tool: fetch a CSV file and map columns to normalized items.
 * Pairs with the batch Orchestrator.
 */
import { createTool } from "@mastra/core/tools";
import { z } from "zod";

import { fetchCsv } from "@/lib/agent/tools/fetch-csv";
export { fetchCsv } from "@/lib/agent/tools/fetch-csv";

export const fetchCsvTool = createTool({
  id: "fetch_csv",
  description:
    "Fetch a public CSV and map columns to normalized items. Config selects which CSV columns map to title/url/summary/etc.",
  inputSchema: z.object({
    url: z.string().url().describe("Public CSV URL"),
    titleField: z.string().default("title"),
    urlField: z.string().default("url"),
    summaryField: z.string().default("summary"),
    authorField: z.string().default("author"),
    dateField: z.string().default("date"),
  }),
  outputSchema: z.object({
    items: z.array(
      z.object({
        title: z.string(),
        url: z.string(),
        summary: z.string().optional(),
        excerpt: z.string().optional(),
        author: z.string().optional(),
        published_at: z.string().optional(),
      }),
    ),
    count: z.number(),
  }),
  execute: async (context) => {
    const items = await fetchCsv(context.url, {
      titleField: context.titleField ?? "title",
      urlField: context.urlField ?? "url",
      summaryField: context.summaryField ?? "summary",
      authorField: context.authorField ?? "author",
      dateField: context.dateField ?? "date",
    });
    return {
      items: items.map((i: import("../../lib/agent/normalize").RawItem) => ({
        title: i.title,
        url: i.url,
        summary: i.summary,
        excerpt: i.excerpt,
        author: i.author,
        published_at: i.published_at,
      })),
      count: items.length,
    };
  },
});
