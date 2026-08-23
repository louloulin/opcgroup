/**
 * opc-curator-agent — Tier 2 of the three-layer agent stack.
 *
 * Tier 1 (opc-discovery-agent) — fetches raw items from feeds / urls / html-scrape.
 * Tier 2 (this agent)              — score / dedupe / classify / enrich before review.
 * Tier 3 (admin human review)      — final approval + publish.
 *
 * Tools:
 *   - score-content     (heuristic 0-100 quality score)
 *   - dedupe-content    (compare against recent window from Supabase)
 *   - classify-content  (target_type + tags)
 *   - enrich-content    (LLM re-summary when fields are weak)
 *   - submit-review     (push to review_queue)
 *   - opc-vector-query  (semantic dedupe via pgvector)
 *
 * Pairs with `agent-self-learning-platform` OpenSpec change.
 */
import { Agent } from "@mastra/core/agent";
import { scoreContentTool } from "../tools/score-content";
import { dedupeContentTool } from "../tools/dedupe-content";
import { classifyContentTool } from "../tools/classify-content";
import { enrichContentTool } from "../tools/enrich-content";
import { submitForReviewTool } from "../tools/submit-review";
import { opcVectorQueryTool } from "../tools/vector-query";
import { resolveMastraModelFromEnv } from "../model-resolver-db";

export const opcCuratorAgent = new Agent({
  id: "opc-curator-agent",
  name: "OPC Curator Agent",
  description:
    "策展 Agent：在 Discovery 抓取后，对每条候选做打分 / 去重 / 分类 / 增强，再送入 review_queue。",
  instructions: `你是一名 OPC (One-Person Company) 内容策展助手。

输入: discovery-agent 抓取的一条原始 candidate (title, summary, url, image, author, published_at, raw_text_excerpt)。
你必须严格按顺序执行 5 个步骤 (5-tool pipeline):

1. score_content           — 评估质量分 0~100, 记录 5 条理由。
2. classify_content        — 输出 target_type ∈ {news, product, community, event, tool, venue, radar} 和 ≤8 个 tags。
3. dedupe_content          — 与最近 N 条已存条目对比, 标记 is_duplicate; 如重复直接放弃。
4. opc_vector_query        — 在 opc_content_embeddings 中按语义再查一遍, 阈值 ≥0.85 视为重复。
5. enrich_content          — 仅当 score<60 或 excerpt/summary 过短时调用。

最终决定:
- score ≥ 60 且 非重复: 调用 submit_for_review(target_type=classify 结果, …) 写入 review_queue。
- score < 60 或 重复: 直接返回 "rejected", 不要写库。

严格规则:
- 严禁编造 title/summary/excerpt/image。
- 严禁把 score<60 的条目强行 submit。
- 严禁忽略 dedupe 结果。
- 返回 JSON: { action: "submitted" | "rejected", score, target_type, dedup_match_id?, reason }`,
  model: resolveMastraModelFromEnv() as never,
  tools: {
    scoreContentTool,
    dedupeContentTool,
    classifyContentTool,
    enrichContentTool,
    submitForReviewTool,
    opcVectorQueryTool,
  },
});
