/**
 * Curator pipeline: score / classify / dedupe tools, used by the orchestrator.
 * Pairs with `agent-self-learning-platform` OpenSpec change.
 */
import { scoreContentTool } from "@/mastra/tools/score-content";
import { classifyContentTool } from "@/mastra/tools/classify-content";
import { dedupeContentTool } from "@/mastra/tools/dedupe-content";
import { opcVectorQueryTool } from "@/mastra/tools/vector-query";
import { getAdminClient } from "../supabase/admin";
import { DEDUPE_WINDOW_DAYS } from "./limits";

export type CuratorDecision = "keep" | "dedupe" | "drop";

/**
 * Returns the dedup_match_id if it is a UUID; otherwise null.
 * Vector-based matches use URL strings which can't be stored in a UUID column.
 */
function extractUuidMatch(id: string | null): string | null {
  if (!id) return null;
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRe.test(id) ? id : null;
}

export type CuratorResult = {
  decision: CuratorDecision;
  score: number;
  scoreReasons: string[];
  target_type: string;
  tags: string[];
  dedup_similarity: number | null;
  dedup_match_id: string | null;
  dedup_reason: string | null;
  /** When dedupe came from a vector match, the matched source URL (non-UUID). */
  dedup_match_url: string | null;
};

export type CuratorInput = {
  title: string;
  summary?: string;
  excerpt?: string;
  url: string;
  image?: string;
  author?: string;
  published_at?: string;
};

/**
 * Run the full curator pipeline on one normalized item:
 *   1. scoreContentTool     — 0-100 quality score
 *   2. classifyContentTool  — target_type + tags
 *   3. dedupeContentTool    — Jaccard/URL/summary compare against recent items
 *   4. opcVectorQueryTool   — pgvector cosine similarity ≥ 0.92 → semantic dedupe
 *
 * Decision rules:
 *   - score < 30                   → "drop"
 *   - jaccard OR cosine ≥ 0.85/0.92 → "dedupe"
 *   - otherwise                    → "keep"
 */
export async function runCuratorPipeline(
  item: CuratorInput,
  sourceTargetType: string,
): Promise<CuratorResult> {
  let decision: CuratorDecision = "keep";
  let score = 50;
  let scoreReasons: string[] = [];
  let target_type = sourceTargetType || "news";
  let tags: string[] = [];
  let dedup_similarity: number | null = null;
  let dedup_match_id: string | null = null;
  let dedup_reason: string | null = null;

  let dedup_match_url: string | null = null;

  // Step 1: Score
  try {
    const sc = await (scoreContentTool.execute as never as (a: unknown) => Promise<{ score: number; reasons: string[] }>)({
      title: item.title,
      summary: item.summary,
      excerpt: item.excerpt ?? "",
      url: item.url,
      image: item.image || undefined,
      author: item.author || undefined,
      published_at: item.published_at || undefined,
    });
    if (typeof sc?.score === "number") {
      score = sc.score;
      scoreReasons = Array.isArray(sc.reasons) ? sc.reasons : [];
    } else {
      console.warn("[curator] score tool returned no numeric score, falling back to 50:", JSON.stringify(sc).slice(0, 200));
    }
  } catch (e) {
    console.warn("[curator] score failed:", (e as Error).message);
  }

  // Step 2: Classify
  try {
    const cl = await (classifyContentTool.execute as never as (a: unknown) => Promise<{ target_type?: string; tags?: string[]; confidence?: number }>)({
      title: item.title,
      summary: item.summary || "",
    });
    if (cl?.target_type) target_type = cl.target_type;
    if (Array.isArray(cl?.tags) && cl.tags.length) tags = cl.tags;
  } catch (e) {
    console.warn("[curator] classify failed:", (e as Error).message);
  }

  // Step 3: Semantic dedupe against recent DB items
  try {
    const admin = getAdminClient();
    if (admin) {
      const since = new Date(Date.now() - DEDUPE_WINDOW_DAYS * 24 * 3600 * 1000).toISOString();
      const { data: recent } = await admin
        .from("extracted_items")
        .select("id, url, title, summary")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(100);
      const recentItems = (recent ?? []).map((r: { id: string; url: string; title: string; summary: string | null }) => ({
        id: r.id,
        url: r.url,
        title: r.title,
        summary: r.summary ?? "",
      }));
      const dup = (await (dedupeContentTool.execute as never as (a: unknown) => Promise<{ is_duplicate: boolean; matched_id: string | null; similarity: number; reason: string }>)({
        candidate: { url: item.url, title: item.title, summary: item.summary },
        recent: recentItems,
      }));
      if (dup.is_duplicate) {
        dedup_similarity = dup.similarity;
        dedup_match_id = dup.matched_id;
        dedup_reason = dup.reason;
      }
    }
  } catch (e) {
    console.warn("[curator] dedupe failed:", (e as Error).message);
  }

  // Step 4: Vector-based semantic dedupe via pgvector (cosine similarity ≥ 0.92)
  // This catches near-duplicates that Jaccard token-overlap misses
  // (e.g. "GPT-5 announced" vs "OpenAI releases GPT-5"). Best-effort: if
  // opc_content_embeddings hasn't been populated yet, the call returns
  // { items: [], total: 0 } and we fall through.
  try {
    const queryText = `${item.title}\n${item.summary ?? ""}`.slice(0, 1500);
    const vecRaw = await (opcVectorQueryTool.execute as never as (a: unknown) => Promise<unknown>)({
      query: queryText,
      topK: 5,
      minScore: 0.7,
    });
    // Defensive parsing: the tool may return { items, total }, { error }, or be wrapped.
    const vecItems = (() => {
      if (!vecRaw || typeof vecRaw !== "object") return [];
      const v = vecRaw as { items?: unknown; result?: unknown; error?: unknown };
      if (Array.isArray(v.items)) return v.items as Array<{ text: string; source_url: string | null; score: number }>;
      if (Array.isArray(v.result)) return v.result as Array<{ text: string; source_url: string | null; score: number }>;
      return [];
    })();
    // The RPC stores similarity directly as 1 - cosine_distance, so .score is already similarity.
    const top = vecItems[0];
    if (top && top.score >= 0.92) {
      // Override the Jaccard dedup with the stronger vector match.
      dedup_similarity = Math.max(dedup_similarity ?? 0, top.score);
      // Use the source_url as a pseudo-match id; orchestrator will look it up.
      if (!dedup_match_id) dedup_match_id = extractUuidMatch(top.source_url) ?? null;
      dedup_match_url = top.source_url ?? null;
      dedup_reason = dedup_reason ?? `vector-cosine-${top.score.toFixed(2)}`;
    }
  } catch (e) {
    console.warn("[curator] vector dedupe failed:", (e as Error).message);
  }

  // Decision logic
  if (score < 30) {
    decision = "drop";
  } else if (dedup_match_id) {
    decision = "dedupe";
  }

  return {
    decision,
    score,
    scoreReasons,
    target_type,
    tags,
    dedup_similarity,
    dedup_match_id,
    dedup_reason,
    dedup_match_url,
  };
}
