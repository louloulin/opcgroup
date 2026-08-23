/**
 * Mastra tool: HTML 选择器自学习（wrap lib/agent/selector-learner.ts）
 *
 *  - Discovery Agent 在抓取空 / 失败时可以调用此工具
 *  - 内部会 fetch HTML，调 LLM 反推 selector，验证 ≥3 命中后写回 DB
 *  - Pairs with `agent-self-learning-platform` OpenSpec change · task 3.4
 */
import { createTool } from "@mastra/core/tools";
import { z } from "zod";
// Re-export the underlying selector-learner so the Orchestrator and the
// Mastra tool share a single path. (The LLM-bound implementation lives in
// src/lib/agent/selector-learner.ts until we move it.)
import { learnSelectors, applyLearnedToConfig, type LearnedSelectors } from "@/lib/agent/selector-learner";
export { learnSelectors, applyLearnedToConfig };
export type { LearnedSelectors };

export const opcHtmlLearnSelectorTool = createTool({
  id: "opc_html_learn_selector",
  description:
    "Self-learning tool: 当 fetch_html_scrape 返回 0 条时，把 listUrl 的 HTML 喂给 LLM 反推 CSS selector，验证 ≥3 条命中后写回 data_sources.config.selectors_learned。",
  inputSchema: z.object({
    listUrl: z.string().url().describe("The list page URL whose selectors rotted"),
    sourceId: z.string().describe("The data_sources.id, used for persistence + 24h dedupe"),
    kind: z.string().default("html-scrape").describe("Source kind, e.g. news/community/products"),
    hint: z.string().optional().describe("Free-form hint passed to the LLM, e.g. 'news list'"),
  }),
  outputSchema: z.object({
    learned: z.boolean().describe("True when selectors were learned and verified"),
    itemSelector: z.string().optional(),
    titleSelector: z.string().optional(),
    urlSelector: z.string().optional(),
    itemsCount: z.number().int().optional(),
    reason: z.string().optional().describe("Why learning failed (when learned=false)"),
  }),
  execute: async (context) => {
    // Fetch the HTML ourselves (cheerio-based validation in selector-learner re-loads it).
    const UA = "OPC-Group-Agent/1.0 (+https://opc.group/bot)";
    try {
      const r = await fetch(context.listUrl, {
        headers: { "User-Agent": UA },
        redirect: "follow",
        signal: AbortSignal.timeout(20_000),
      });
      if (!r.ok) {
        return { learned: false, reason: `fetch ${r.status} ${r.statusText}` };
      }
      const html = (await r.text()).slice(0, 200_000);

      const sel = await learnSelectors({
        html,
        url: context.listUrl,
        kind: context.kind ?? "html-scrape",
        sourceId: context.sourceId,
        hint: context.hint,
      });
      if (!sel) {
        return { learned: false, reason: "no_valid_selector_or_recently_learned" };
      }
      return {
        learned: true,
        itemSelector: sel.itemSelector,
        titleSelector: sel.titleSelector,
        urlSelector: sel.urlSelector,
      };
    } catch (e) {
      return { learned: false, reason: e instanceof Error ? e.message : "unknown" };
    }
  },
});
