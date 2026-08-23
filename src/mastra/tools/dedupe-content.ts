/**
 * Detect duplicates among a candidate item and a window of recent items.
 * Pairs with `agent-self-learning-platform` OpenSpec change.
 *
 * Strategy:
 *   - Title Jaccard (token set) ≥ 0.85 → likely duplicate
 *   - URL host+path prefix match → likely duplicate
 *   - URL hash exact match → confirmed duplicate
 *   - Summary prefix (80 chars) identical → likely duplicate
 */
import { createTool } from "@mastra/core/tools";
import { z } from "zod";

function tokenize(s: string): Set<string> {
  return new Set(
    s
      .toLowerCase()
      .replace(/[\p{P}\p{S}]+/gu, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 2),
  );
}
function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 1;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : inter / union;
}

export const dedupeContentTool = createTool({
  id: "dedupe-content",
  description:
    "对比候选条目与最近 N 条已存条目，给出是否重复 + 最相似条目 id + 相似度。",
  inputSchema: z.object({
    candidate: z.object({
      url: z.string().url(),
      title: z.string().max(300),
      summary: z.string().max(2_000),
    }),
    recent: z.array(
      z.object({
        id: z.string(),
        url: z.string().url(),
        title: z.string(),
        summary: z.string(),
      }),
    ).max(200),
  }),
  outputSchema: z.object({
    is_duplicate: z.boolean(),
    matched_id: z.string().nullable(),
    similarity: z.number().min(0).max(1),
    reason: z.string(),
  }),
  execute: async (context) => {
    const candTitle = tokenize(context.candidate.title);
    const candPrefix = context.candidate.summary.slice(0, 80);
    let candHostPath = "";
    try {
      const u = new URL(context.candidate.url);
      candHostPath = (u.host + u.pathname).replace(/\/$/, "").toLowerCase();
    } catch { /* ignore */ }

    let bestId: string | null = null;
    let bestScore = 0;
    let bestReason = "no-similar";

    for (const r of context.recent) {
      // 1) URL hash match
      let s = 0;
      let reason = "";
      try {
        const ru = new URL(r.url);
        const rhp = (ru.host + ru.pathname).replace(/\/$/, "").toLowerCase();
        if (rhp === candHostPath) { s = 1; reason = "url-hostpath-exact"; }
        else if (rhp.startsWith(candHostPath) || candHostPath.startsWith(rhp)) {
          s = 0.85; reason = "url-hostpath-prefix";
        }
      } catch { /* ignore */ }

      // 2) Title Jaccard
      const j = jaccard(candTitle, tokenize(r.title));
      if (j > s) { s = j; reason = `title-jaccard-${j.toFixed(2)}`; }

      // 3) Summary prefix
      if (r.summary.slice(0, 80) === candPrefix && candPrefix.length >= 40) {
        if (0.9 > s) { s = 0.9; reason = "summary-prefix-equal"; }
      }

      if (s > bestScore) {
        bestScore = s;
        bestId = r.id;
        bestReason = reason;
      }
    }

    const dup = bestScore >= 0.85;
    return {
      is_duplicate: dup,
      matched_id: dup ? bestId : null,
      similarity: bestScore,
      reason: dup ? bestReason : `below-threshold-${bestScore.toFixed(2)}`,
    };
  },
});
