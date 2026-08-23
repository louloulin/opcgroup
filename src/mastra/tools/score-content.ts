/**
 * Score content quality: 0-100.
 * Pairs with `agent-self-learning-platform` OpenSpec change.
 *
 * Heuristics:
 *   - Title length (sweet 20-120 chars)
 *   - Summary length (sweet 80-280 chars)
 *   - Has image? (+10)
 *   - Has author? (+5)
 *   - Has published_at? (+5)
 *   - URL host looks reputable (not localhost / .local / shortener) (+5)
 *   - Excerpt length (sweet 100-480 chars)
 */
import { createTool } from "@mastra/core/tools";
import { z } from "zod";

export const scoreContentTool = createTool({
  id: "score-content",
  description: "对一条候选条目给出 0~100 的质量分 + 5 条理由，便于人工筛选。",
  inputSchema: z.object({
    title: z.string().max(300),
    summary: z.string().max(2_000),
    excerpt: z.string().max(1_000).optional(),
    url: z.string().url(),
    image: z.union([z.string().url(), z.literal("")]).optional().transform((v) => (v ? v : undefined)),
    author: z.string().max(200).optional(),
    published_at: z.string().optional(),
  }),
  outputSchema: z.object({
    score: z.number().min(0).max(100),
    reasons: z.array(z.string()).max(8),
  }),
  execute: async (context) => {
    const reasons: string[] = [];
    let s = 50;

    const tlen = context.title.trim().length;
    if (tlen === 0) { s -= 30; reasons.push("title-empty"); }
    else if (tlen < 10) { s -= 15; reasons.push("title-too-short"); }
    else if (tlen > 200) { s -= 10; reasons.push("title-truncated"); }
    else if (tlen >= 20 && tlen <= 120) { s += 5; reasons.push("title-length-ok"); }

    const slen = context.summary.trim().length;
    if (slen === 0) { s -= 15; reasons.push("summary-empty"); }
    else if (slen < 40) { s -= 5; reasons.push("summary-too-short"); }
    else if (slen > 280) { s -= 5; reasons.push("summary-truncated"); }
    else { s += 5; reasons.push("summary-length-ok"); }

    const elen = (context.excerpt ?? "").trim().length;
    if (elen >= 100 && elen <= 480) { s += 3; reasons.push("excerpt-length-ok"); }
    else if (elen === 0) { s -= 3; reasons.push("excerpt-empty"); }

    if (context.image) { s += 10; reasons.push("has-image"); }
    if (context.author) { s += 5; reasons.push("has-author"); }
    if (context.published_at) { s += 5; reasons.push("has-published-at"); }

    try {
      const host = new URL(context.url).hostname.toLowerCase();
      if (host === "localhost" || host.endsWith(".local")) {
        s -= 30;
        reasons.push("url-localhost");
      } else if (/(?:^|\.)(bit\.ly|tinyurl|t\.co|goo\.gl|ow\.ly)$/.test(host) || /^(bit\.ly|tinyurl|t\.co|goo\.gl|ow\.ly)$/.test(host)) {
        s -= 10;
        reasons.push("url-shortener");
      } else if (host.split(".").length >= 2) {
        s += 5;
        reasons.push("url-reputable");
      }
    } catch {
      s -= 5;
      reasons.push("url-invalid");
    }

    return { score: Math.max(0, Math.min(100, s)), reasons };
  },
});
