/**
 * Mastra tool: fetch a JSON API and map fields to normalized items.
 * Pairs with the batch Orchestrator (cron / CLI) and the chat agent.
 */
import { createTool } from "@mastra/core/tools";
import { z } from "zod";

// Re-export the underlying function so the Orchestrator can share the path.
import { fetchJsonApi } from "@/lib/agent/tools/fetch-json-api";
export { fetchJsonApi } from "@/lib/agent/tools/fetch-json-api";

export const fetchJsonApiTool = createTool({
  id: "fetch_json_api",
  description:
    "Fetch a public JSON API and map fields to normalized items. Config selects which JSON path holds the list and which fields map to title/url/summary/etc.",
  inputSchema: z.object({
    url: z.string().url().describe("Public JSON API URL"),
    path: z.string().optional().describe("Dotted path to the items array, e.g. 'data.items'"),
    titleField: z.string().default("title"),
    urlField: z.string().default("url"),
    summaryField: z.string().default("summary"),
    imageField: z.string().default("image"),
    authorField: z.string().default("author"),
    dateField: z.string().default("published_at"),
    maxItems: z.number().int().min(1).max(200).default(30),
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
    const items = await fetchJsonApi(context.url, {
      path: context.path ?? "",
      titleField: context.titleField ?? "title",
      urlField: context.urlField ?? "url",
      summaryField: context.summaryField ?? "summary",
      imageField: context.imageField ?? "image",
      authorField: context.authorField ?? "author",
      dateField: context.dateField ?? "published_at",
      maxItems: context.maxItems ?? 30,
    });
    return {
      items: items.map((i: import("../../lib/agent/normalize").RawItem) => ({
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
