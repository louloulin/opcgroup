/**
 * Classify a candidate item into target_type + topical tags.
 * Pairs with `agent-self-learning-platform` OpenSpec change.
 *
 * Uses simple keyword/regex heuristics first (no LLM cost); the agent may
 * override with LLM classification when confidence is low.
 */
import { createTool } from "@mastra/core/tools";
import { z } from "zod";

type TargetType = "news" | "product" | "community" | "event" | "tool" | "venue" | "radar";

const RULES: Array<{
  type: TargetType;
  keywords: RegExp;
  weight: number;
}> = [
  { type: "tool",      keywords: /(tool|工具|app|应用|saas|github\.com|cli|npm|cargo)/i, weight: 0.4 },
  { type: "product",   keywords: /(product|产品|launch|发布|上线|review|评测|体验)/i, weight: 0.35 },
  { type: "event",     keywords: /(event|meetup|hackathon|conference|活动|meet|沙龙|聚会)/i, weight: 0.5 },
  { type: "venue",     keywords: /(venue|coworking|cafe|space|场地|咖啡|空间|办公室)/i, weight: 0.4 },
  { type: "community", keywords: /(community|社群|社区|slack|discord|telegram|newsletter)/i, weight: 0.4 },
  { type: "radar",     keywords: /(radar|trends?|报告|白皮书|annual|年度|quarterly|季度)/i, weight: 0.3 },
  { type: "news",      keywords: /./, weight: 0.1 }, // fallback
];

export const classifyContentTool = createTool({
  id: "classify-content",
  description: "基于 title/summary 关键词给出 target_type + tags + 置信度。",
  inputSchema: z.object({
    title: z.string().max(300),
    summary: z.string().max(2_000),
  }),
  outputSchema: z.object({
    target_type: z.enum(["news", "product", "community", "event", "tool", "venue", "radar"]),
    tags: z.array(z.string()).max(8),
    confidence: z.number().min(0).max(1),
    reason: z.string(),
  }),
  execute: async (context) => {
    const text = `${context.title}\n${context.summary}`.toLowerCase();
    const scores = new Map<TargetType, number>();
    for (const r of RULES) {
      if (r.keywords.test(text)) {
        scores.set(r.type, (scores.get(r.type) ?? 0) + r.weight);
      }
    }
    let best: TargetType = "news";
    let bestScore = 0;
    for (const [t, s] of scores) {
      if (s > bestScore) { bestScore = s; best = t; }
    }

    const tags: string[] = [];
    if (/solo|独立|founder|创始人|individual|individualist/i.test(text)) tags.push("solo");
    if (/ai|gpt|llm|agent/i.test(text)) tags.push("ai");
    if (/indie/i.test(text)) tags.push("indie");
    if (/productivity|生产力|效率/i.test(text)) tags.push("productivity");
    if (/remote|远程|async/i.test(text)) tags.push("remote");
    if (/cn|中国|国产|中文/i.test(text)) tags.push("cn");

    const confidence = Math.min(1, bestScore);
    return {
      target_type: best,
      tags: tags.slice(0, 8),
      confidence,
      reason: `keyword match: ${best}=${bestScore.toFixed(2)}`,
    };
  },
});
