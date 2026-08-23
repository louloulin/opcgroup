/**
 * Parallel enrichment: re-summarize, re-image, re-excerpt using LLM + tool data.
 * Pairs with `agent-self-learning-platform` OpenSpec change.
 *
 * Strategy: keep raw_text/raw_json immutable; only overwrite summary/excerpt/title
 * if the new value is "better" (longer summary, non-empty excerpt).
 */
import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import { resolveMastraModel } from "../model-resolver-db";
import { generateText } from "ai";

export const enrichContentTool = createTool({
  id: "enrich-content",
  description:
    "对一条 extracted_items 草稿做一次轻量增强：若原文无 excerpt / summary 过短 / 缺 image，返回建议字段；不修改 raw_text。",
  inputSchema: z.object({
    title: z.string().max(300),
    url: z.string().url(),
    raw_text_excerpt: z.string().max(8_000).describe("raw_text 前 8K 字符"),
    image: z.string().url().optional(),
  }),
  outputSchema: z.object({
    title: z.string().max(200).optional(),
    summary: z.string().max(300).optional(),
    excerpt: z.string().max(500).optional(),
    image: z.string().url().optional(),
    confidence: z.number().min(0).max(1),
    reason: z.string(),
  }),
  execute: async (context) => {
    const model = await resolveMastraModel() as unknown as Parameters<typeof generateText>[0]["model"];
    if (!model) {
      return {
        confidence: 0,
        reason: "no LLM model configured (env MASTRA_DEFAULT_MODEL)",
      };
    }
    try {
      const { text } = await generateText({
        model,
        system: [
          "你是一个 OPC 内容增强助手。",
          "任务: 基于提供的 raw_text_excerpt, 输出 JSON 字段:",
          '  - title (≤200 字, 若原 title 已充分可省略)',
          '  - summary (≤300 字, 中文 1-2 句概括)',
          '  - excerpt (≤500 字, 中文, 抓人开头)',
          '  - confidence (0~1, 你的确信度)',
          '  - reason (≤50 字, 简要说明)',
          "不要编造事实, 不要超出 raw_text_excerpt 范围。",
        ].join("\n"),
        prompt: JSON.stringify({
          title: context.title,
          url: context.url,
          image: context.image,
          raw_text_excerpt: context.raw_text_excerpt,
        }),
      });
      // Best-effort JSON parse; on failure return raw text as summary fallback.
      try {
        const parsed = JSON.parse(text);
        return {
          title: typeof parsed.title === "string" ? parsed.title.slice(0, 200) : undefined,
          summary: typeof parsed.summary === "string" ? parsed.summary.slice(0, 300) : undefined,
          excerpt: typeof parsed.excerpt === "string" ? parsed.excerpt.slice(0, 500) : undefined,
          image: context.image,
          confidence: Number(parsed.confidence ?? 0.6),
          reason: String(parsed.reason ?? "ok").slice(0, 50),
        };
      } catch {
        return {
          summary: text.slice(0, 300),
          excerpt: text.slice(0, 500),
          confidence: 0.4,
          reason: "fallback: llm returned non-json, using as summary",
        };
      }
    } catch (e) {
      return {
        confidence: 0,
        reason: `llm error: ${e instanceof Error ? e.message : String(e)}`.slice(0, 200),
      };
    }
  },
});
