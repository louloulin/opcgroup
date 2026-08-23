/**
 * Discover → Curate → Human review → Publish workflow.
 *
 * Pairs with `agent-self-learning-platform` OpenSpec change.
 *
 * ⚠️  STATUS: documentation-only. As of task 8.3 this workflow is NOT
 *    registered in `src/mastra/index.ts`. The orchestrator
 *    (`src/lib/agent/orchestrator.ts`) implements the same flow inline and
 *    additionally covers post-7.x self-learning rotation, multi-modal
 *    assets, and the curator pipeline. This file is kept here as a
 *    reference design that exercises Mastra's `suspend/resume` pattern for
 *    the future "human-review approval gate" feature.
 *
 * Steps (when wired back in):
 *   1. fetch-items     — pulls from one data_source via the existing fetch_* tool.
 *   2. curate          — runs curator agent (score/dedupe/classify/enrich) in parallel.
 *   3. await-review    — suspends workflow until an admin approves/rejects in the queue.
 *   4. publish         — marks approved items as published and updates data_source health.
 */
import { createStep, createWorkflow } from "@mastra/core/workflows";
import { z } from "zod";
import { getAdminClient } from "@/lib/supabase/admin";

/* -------------------------------------------------------------------------- */
/*                                   schemas                                  */
/* -------------------------------------------------------------------------- */

const FetchInputSchema = z.object({
  sourceId: z.string().uuid(),
});

const FetchOutputSchema = z.object({
  sourceId: z.string(),
  rawItems: z.array(
    z.object({
      url: z.string(),
      title: z.string(),
      summary: z.string(),
      excerpt: z.string().optional(),
      image: z.string().optional(),
      author: z.string().optional(),
      published_at: z.string().optional(),
    }),
  ),
  fetchError: z.string().optional(),
});

type FetchedItem = z.infer<typeof FetchOutputSchema>["rawItems"][number];

function normalizeFetchedItem(item: {
  url: string;
  title: string;
  summary?: string | null;
  excerpt?: string | null;
  image?: string | null;
  author?: string | null;
  published_at?: string | null;
}): FetchedItem {
  return {
    url: item.url,
    title: item.title,
    summary: item.summary ?? item.excerpt ?? "",
    excerpt: item.excerpt ?? undefined,
    image: item.image ?? undefined,
    author: item.author ?? undefined,
    published_at: item.published_at ?? undefined,
  };
}

/* -------------------------------------------------------------------------- */
/*                                   steps                                    */
/* -------------------------------------------------------------------------- */

const fetchItemsStep = createStep({
  id: "fetch-items",
  description: "调用对应的 fetch_* 工具拿到原始 raw items",
  inputSchema: FetchInputSchema,
  outputSchema: FetchOutputSchema,
  execute: async ({ inputData }) => {
    const admin = getAdminClient();
    if (!admin) return { sourceId: inputData.sourceId, rawItems: [], fetchError: "no admin client" };

    const { data: source, error } = await admin
      .from("data_sources")
      .select("id, kind, config, name")
      .eq("id", inputData.sourceId)
      .single();
    if (error || !source) return { sourceId: inputData.sourceId, rawItems: [], fetchError: "source-not-found" };

    try {
      let items: FetchedItem[] = [];
      if (source.kind === "rss") {
        const { fetchRss } = await import("@/lib/agent/tools/fetch-rss");
        const cfg = (source.config ?? {}) as Record<string, unknown>;
        const r = await fetchRss(cfg.url as string, cfg.maxItems as number | undefined);
        items = r.map(normalizeFetchedItem);
      } else if (source.kind === "json-api") {
        const { fetchJsonApi } = await import("@/lib/agent/tools/fetch-json-api");
        const r = await fetchJsonApi((source.config ?? {}) as never);
        items = r.map(normalizeFetchedItem);
      } else if (source.kind === "url-quote") {
        const { fetchUrl } = await import("@/lib/agent/tools/fetch-url");
        const r = await fetchUrl(((source.config ?? {}) as Record<string, unknown>).url as string);
        items = r ? [normalizeFetchedItem(r)] : [];
      } else if (source.kind === "html-scrape") {
        const { fetchHtmlScrape } = await import("@/lib/agent/tools/fetch-html-scrape");
        const r = await fetchHtmlScrape((source.config ?? {}) as never);
        items = r.map(normalizeFetchedItem);
      } else {
        return { sourceId: inputData.sourceId, rawItems: [], fetchError: `unsupported-kind-${source.kind}` };
      }
      return { sourceId: inputData.sourceId, rawItems: items };
    } catch (e) {
      return { sourceId: inputData.sourceId, rawItems: [], fetchError: e instanceof Error ? e.message : String(e) };
    }
  },
});

const CurateInputSchema = FetchOutputSchema;
const ItemShape = z.object({
  url: z.string(),
  title: z.string(),
  summary: z.string(),
  excerpt: z.string().optional(),
  image: z.string().optional(),
  author: z.string().optional(),
  published_at: z.string().optional(),
});
const CurateOutputSchema = FetchOutputSchema.extend({
  curatedItems: z.array(
    ItemShape.extend({
      score: z.number(),
      target_type: z.string(),
      is_duplicate: z.boolean(),
    }),
  ),
});

const curateStep = createStep({
  id: "curate",
  description: "策展：score / dedupe / classify（轻量启发式）",
  inputSchema: CurateInputSchema,
  outputSchema: CurateOutputSchema,
  execute: async ({ inputData }) => {
    const { scoreContentTool } = await import("../tools/score-content");
    const { classifyContentTool } = await import("../tools/classify-content");
    const { dedupeContentTool } = await import("../tools/dedupe-content");

    const admin = getAdminClient();
    const recent: { id: string; url: string; title: string; summary: string }[] = [];
    if (admin) {
      const { data } = await admin
        .from("extracted_items")
        .select("id, url, title, summary")
        .order("created_at", { ascending: false })
        .limit(50);
      for (const r of (data ?? []) as Array<{ id: string; url: string; title: string; summary: string | null }>) {
        recent.push({ id: r.id, url: r.url, title: r.title, summary: r.summary ?? "" });
      }
    }

    const curated: z.infer<typeof CurateOutputSchema>["curatedItems"] = [];
    for (const item of inputData.rawItems) {
      try {
        const score = await (scoreContentTool.execute as never as (a: unknown) => Promise<{ score: number }>)({
          title: item.title,
          summary: item.summary,
          excerpt: item.excerpt ?? "",
          url: item.url,
          image: item.image || undefined,
          author: item.author || undefined,
          published_at: item.published_at || undefined,
        });
        const cls = await (classifyContentTool.execute as never as (a: unknown) => Promise<{ target_type?: string }>)({
          title: item.title,
          summary: item.summary || "",
        });
        const dup = await (dedupeContentTool.execute as never as (a: unknown) => Promise<{ is_duplicate: boolean }>)({
          candidate: { url: item.url, title: item.title, summary: item.summary },
          recent,
        });
        if (dup.is_duplicate) continue;
        if (score.score < 30) continue;
        curated.push({ ...item, score: score.score, target_type: cls.target_type ?? "", is_duplicate: false });
      } catch (e) {
        // Surface tool failures instead of swallowing them silently (7.3 fix pattern).
        console.warn(`[discover-workflow] curate failed for url=${item.url}:`, e instanceof Error ? e.message : e);
      }
    }

    return { ...inputData, curatedItems: curated };
  },
});

const ReviewInputSchema = CurateOutputSchema;
const ReviewOutputSchema = CurateOutputSchema.extend({
  reviewQueueIds: z.array(z.string()),
  approved: z.array(z.string()),
});

const awaitReviewStep = createStep({
  id: "await-review",
  description: "把候选条目写入 review_queue 并 suspend，等待 admin 审批",
  inputSchema: ReviewInputSchema,
  outputSchema: ReviewOutputSchema,
  execute: async ({ inputData, suspend, resumeData }) => {
    if (resumeData && typeof resumeData === "object" && "approved" in (resumeData as Record<string, unknown>)) {
      const r = resumeData as { approved: string[]; rejected: string[] };
      return { ...inputData, reviewQueueIds: r.approved.concat(r.rejected ?? []), approved: r.approved };
    }

    const admin = getAdminClient();
    if (!admin || inputData.curatedItems.length === 0) {
      return { ...inputData, reviewQueueIds: [], approved: [] };
    }

    const rows = inputData.curatedItems.map((c) => ({
      source_id: inputData.sourceId,
      target_type: c.target_type,
      url: c.url,
      title: c.title,
      summary: c.summary,
      excerpt: c.excerpt ?? null,
      image: c.image ?? null,
      author: c.author ?? null,
      published_at: c.published_at ?? null,
      status: "pending",
      raw_json: { score: c.score },
    }));
    const { data } = await admin.from("review_queue").insert(rows as never).select("id");
    const ids = (data ?? []).map((r) => r.id as string);

    if (ids.length > 0) {
      await suspend?.({ reviewQueueIds: ids, message: "等待管理员审批" });
    }
    return { ...inputData, reviewQueueIds: ids, approved: [] };
  },
});

const PublishInputSchema = ReviewOutputSchema;
const PublishOutputSchema = ReviewOutputSchema.extend({
  publishedCount: z.number(),
  rejectedCount: z.number(),
});

const publishStep = createStep({
  id: "publish",
  description: "把已批准的 review_queue 条目标记为 published",
  inputSchema: PublishInputSchema,
  outputSchema: PublishOutputSchema,
  execute: async ({ inputData }) => {
    const admin = getAdminClient();
    if (!admin) return { ...inputData, publishedCount: 0, rejectedCount: 0 };

    let published = 0;
    let rejected = 0;
    if (inputData.approved.length > 0) {
      const { count } = await admin
        .from("review_queue")
        .update({ status: "approved" }, { count: "exact" })
        .in("id", inputData.approved);
      published = count ?? 0;
    }
    const rejectedIds = inputData.reviewQueueIds.filter((id) => !inputData.approved.includes(id));
    if (rejectedIds.length > 0) {
      const { count } = await admin
        .from("review_queue")
        .update({ status: "rejected" }, { count: "exact" })
        .in("id", rejectedIds);
      rejected = count ?? 0;
    }
    return { ...inputData, publishedCount: published, rejectedCount: rejected };
  },
});

/* -------------------------------------------------------------------------- */
/*                                 workflow                                   */
/* -------------------------------------------------------------------------- */

export const discoverWorkflow = createWorkflow({
  id: "opc-discover-workflow",
  description: "OPC 发现 → 策展 → 人工审批 → 发布",
  inputSchema: FetchInputSchema,
  outputSchema: PublishOutputSchema,
})
  .then(fetchItemsStep)
  .then(curateStep)
  .then(awaitReviewStep)
  .then(publishStep);

discoverWorkflow.commit();
