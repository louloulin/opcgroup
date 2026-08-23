/**
 * Enrichment workflow: re-summarize + re-image weak items already in extracted_items.
 *
 * Pairs with `agent-self-learning-platform` OpenSpec change.
 *
 * Trigger: cron weekly OR manual "Enrich stale items" button on /admin/agent.
 * Input:  { limit: number } — max items to process per run.
 * Output: { processed: number, skipped: number, errored: number }
 */
import { createStep, createWorkflow } from "@mastra/core/workflows";
import { z } from "zod";
import { getAdminClient } from "@/lib/supabase/admin";

const STALE_DAYS = 14;

const enrichStep = createStep({
  id: "enrich-stale-items",
  description: "扫描最近未更新的 extracted_items 并尝试 enrich",
  inputSchema: z.object({ limit: z.number().int().min(1).max(500).default(50) }),
  outputSchema: z.object({
    processed: z.number(),
    skipped: z.number(),
    errored: z.number(),
  }),
  execute: async ({ inputData }) => {
    const admin = getAdminClient();
    if (!admin) return { processed: 0, skipped: 0, errored: 0 };

    const cutoff = new Date(Date.now() - STALE_DAYS * 24 * 3600 * 1000).toISOString();
    const { data: stale } = await admin
      .from("extracted_items")
      .select("id, url, title, summary, excerpt, image")
      .lt("created_at", cutoff)
      .order("created_at", { ascending: true })
      .limit(inputData.limit);

    if (!stale || stale.length === 0) return { processed: 0, skipped: 0, errored: 0 };

    const { enrichContentTool } = await import("../tools/enrich-content");
    let processed = 0, skipped = 0, errored = 0;
    for (const it of stale) {
      if ((it.excerpt ?? "").length >= 200 && (it.summary ?? "").length >= 80) {
        skipped++;
        continue;
      }
      try {
        const r = await (enrichContentTool.execute as never as (a: unknown) => Promise<{ confidence: number; summary?: string; excerpt?: string }>)({
          context: {
            title: it.title ?? "",
            url: it.url,
            raw_text_excerpt: (it.summary ?? "").slice(0, 8_000),
            image: it.image ?? undefined,
          },
        });
        if (r.confidence > 0.5 && (r.summary || r.excerpt)) {
          await admin
            .from("extracted_items")
            .update({
              summary: r.summary ?? undefined,
              excerpt: r.excerpt ?? undefined,
            })
            .eq("id", it.id);
          processed++;
        } else {
          skipped++;
        }
      } catch {
        errored++;
      }
    }

    return { processed, skipped, errored };
  },
});

export const enrichWorkflow = createWorkflow({
  id: "opc-enrich-workflow",
  description: "批量 enrich 陈旧 extracted_items",
  inputSchema: z.object({ limit: z.number().int().min(1).max(500).default(50) }),
  outputSchema: z.object({
    processed: z.number(),
    skipped: z.number(),
    errored: z.number(),
  }),
}).then(enrichStep);

enrichWorkflow.commit();
