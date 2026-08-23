/**
 * Vector similarity search tool backed by opc_content_embeddings (pgvector).
 *
 * Pairs with `agent-self-learning-platform` OpenSpec change.
 */
import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import { getAdminClient } from "@/lib/supabase/admin";

export const opcVectorQueryTool = createTool({
  id: "opc-vector-query",
  description:
    "在 opc_content_embeddings 中按自然语言查询最相似的 Top-K 条目；返回 text / source_url / score。",
  inputSchema: z.object({
    query: z.string().describe("自然语言查询"),
    topK: z.number().int().min(1).max(20).default(5).describe("返回 top-K"),
    minScore: z.number().min(0).max(1).default(0.5).describe("相似度下限"),
  }),
  outputSchema: z.object({
    items: z.array(
      z.object({
        text: z.string(),
        source_url: z.string().nullable(),
        score: z.number(),
        metadata: z.record(z.unknown()).optional(),
      }),
    ),
    total: z.number(),
  }),
  execute: async (context) => {
    const admin = getAdminClient();
    if (!admin) return { items: [], total: 0 };

    // RPC search_content_embeddings(query text, match_count int, min_score float)
    // Wraps pgvector <=> (cosine distance) ordering.
    const { data, error } = await admin.rpc("search_opc_content_embeddings" as never, {
      query_text: context.query,
      match_count: context.topK,
      min_score: context.minScore,
    } as never);

    if (error || !data) {
      // Graceful degradation: empty result is fine; embedding pipeline may not be ready.
      return { items: [], total: 0 };
    }
    const items = data as unknown as Array<{ text: string; source_url: string | null; score: number; metadata?: Record<string, unknown> }>;
    return { items, total: items.length };
  },
});
