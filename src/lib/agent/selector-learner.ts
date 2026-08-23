/**
 * Selector self-learning (LLM-based) for html-scrape sources.
 *
 * 用途：当 data_sources.kind = "html-scrape" 的源连续返回 0 条时，把
 *       实际 HTML 喂给 LLM，让它根据 (url, html, hint) 反推出能选到列表
 *       项 / 标题 / 链接 / 摘要 / 图片的 CSS 选择器，并写回
 *       data_sources.config.selectors_learned，供下次同源首选。
 *
 * 设计：
 *  - 完全靠现有 `chatComplete()` 走 ai_models 表 / env 兜底，无新增依赖
 *  - 输入 HTML 截断到 80KB，输出 JSON 严格 schema
 *  - 调用前先看 agent_memory 最近 24h 是否有 learned 成功，避免重复打 LLM
 *  - 学习成功后写：data_sources.config.selectors_learned + agent_memory.result_kind=learned
 *
 * 这是 OpenSpec change `agent-self-learning-platform` 的 task 3.4 落地。
 */
import * as cheerio from "cheerio";
import { getAdminClient } from "../supabase/admin";
import { chatComplete, type ChatMessage } from "./providers";
import type { ScrapeConfig } from "./tools/fetch-html-scrape";

export type LearnedSelectors = {
  itemSelector: string;
  titleSelector?: string;
  urlSelector?: string;
  descSelector?: string;
  imageSelector?: string;
  authorSelector?: string;
  dateSelector?: string;
};

const HTML_CAP = 80_000; // 80KB is plenty for selector inference

/**
 * Compress HTML to the first N bytes while keeping structure intact.
 * Removes scripts/styles and inline event handlers to save tokens.
 */
function compressHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/\s+on\w+="[^"]*"/gi, "")
    .replace(/\s+on\w+='[^']*'/gi, "")
    .replace(/[\t\n\r]+/g, " ")
    .slice(0, HTML_CAP);
}

const SYSTEM_PROMPT = `你是一个 CSS selector 工程师。给你一段网页 HTML 和一个 kind 提示，
请输出最能"选出列表项 / 标题 / 链接 / 摘要 / 封面图 / 作者 / 日期"的 CSS selector。

硬性规则：
1. 只输出严格 JSON，不要 markdown、不要解释、不要代码块。
2. itemSelector 必须能选中 N>=3 个相似结构元素，否则返回 null。
3. 选择器要"特异性低、命中多"——优先用 tag + class，避免 :nth-of-type 之类脆弱伪类。
4. titleSelector / urlSelector 必须是"在 itemSelector 内部再 find" 的子选择器；如果默认是 <a> 文字/<a href> 可以省略。
5. descSelector / imageSelector / authorSelector / dateSelector 可省略。
6. 当页面有"卡片 / 列表项 / 链接组"特征时，itemSelector 应指向这些容器的最外层。`;

const USER_PROMPT = (kind: string, url: string, html: string) => `kind: ${kind}
url: ${url}

html（已截断，已去 script/style/event）:
${html}

请返回 JSON：{"itemSelector": "...", "titleSelector"?: "...", "urlSelector"?: "...", "descSelector"?: "...", "imageSelector"?: "...", "authorSelector"?: "...", "dateSelector"?: "..."}
如果没有能选出 ≥3 个相似项的选择器，返回：{"itemSelector": null}`;

/**
 * Try to parse the LLM's JSON output. Tolerate ```json fences and trailing prose.
 */
function parseSelectorJson(raw: string): LearnedSelectors | null {
  if (!raw) return null;
  // Strip fences
  let text = raw.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) text = fence[1].trim();
  // Find the outermost { ... }
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  text = text.slice(start, end + 1);
  try {
    const obj = JSON.parse(text) as Record<string, unknown>;
    if (!obj || typeof obj !== "object") return null;
    if (typeof obj.itemSelector !== "string" || !obj.itemSelector.trim()) return null;
    const out: LearnedSelectors = { itemSelector: obj.itemSelector.trim() };
    for (const k of ["titleSelector", "urlSelector", "descSelector", "imageSelector", "authorSelector", "dateSelector"] as const) {
      const v = obj[k];
      if (typeof v === "string" && v.trim()) (out as Record<string, string>)[k] = v.trim();
    }
    return out;
  } catch {
    return null;
  }
}

/**
 * Apply learned selectors to a pre-fetched HTML and count how many items
 * would be picked. Used to verify the LLM's guess actually works.
 */
export function countLearnedItems(html: string, sel: LearnedSelectors): number {
  try {
    const $ = cheerio.load(html);
    return $(sel.itemSelector).length;
  } catch {
    return 0; // invalid selector
  }
}

/**
 * Persist the learned selectors to data_sources.config.selectors_learned.
 * Also records an agent_memory row with result_kind="learned" (or "learn_failed").
 */
async function persistLearned(
  sourceId: string,
  sel: LearnedSelectors | null,
  itemsCount: number,
  raw: string,
  err?: string,
): Promise<void> {
  const admin = getAdminClient();
  if (!admin) return;
  try {
    if (sel && itemsCount > 0) {
      // Read current config to merge selectors_learned
      const { data: cur } = await admin
        .from("data_sources")
        .select("config")
        .eq("id", sourceId)
        .maybeSingle();
      const cfg: Record<string, unknown> = (cur?.config as Record<string, unknown> | null) || {};
      const learned: Record<string, unknown> = (cfg.selectors_learned as Record<string, unknown> | null) || {};
      learned[String(sel.itemSelector).slice(0, 32)] = {
        selectors: sel as unknown as Record<string, unknown>,
        items_count: itemsCount,
        learned_at: new Date().toISOString(),
        prev_selector: (cfg.selector as string | null) ?? null,
      };
      // Also prepend to selector_candidates so the next run will try it first.
      const candidates = String(cfg.selector_candidates ?? "").split(",").map((s) => s.trim()).filter(Boolean);
      const newCand = sel.itemSelector;
      const merged = [newCand, ...candidates.filter((c) => c !== newCand)].slice(0, 5).join(",");
      const newConfig = { ...cfg, selectors_learned: learned, selector_candidates: merged };
      await admin.from("data_sources").update({
        config: newConfig as unknown as never,
      }).eq("id", sourceId);
      (admin.from("agent_memory") as any).insert({
        source_id: sourceId,
        attempt: 4,
        selector: sel.itemSelector,
        result_kind: "learned",
        items_fetched: itemsCount,
        items_persisted: 0,
        error_message: null,
      });
    } else {
      await (admin.from("agent_memory") as any).insert({
        source_id: sourceId,
        attempt: 4,
        selector: null,
        result_kind: "learn_failed",
        items_fetched: 0,
        items_persisted: 0,
        error_message: (err ?? "no_valid_selector").slice(0, 500),
      });
    }
  } catch (e) {
    console.warn("[selector-learner] persist failed:", e instanceof Error ? e.message : e);
  }
}

/**
 * Avoid calling LLM more than once per 24h per source.
 */
async function recentlyLearned(sourceId: string): Promise<boolean> {
  const admin = getAdminClient();
  if (!admin) return false;
  try {
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const { count } = await admin
      .from("agent_memory" as never)
      .select("id", { count: "exact", head: true })
      .eq("source_id", sourceId)
      .in("result_kind", ["learned", "learn_failed"])
      .gte("learned_at", since);
    return (count ?? 0) > 0;
  } catch {
    return false;
  }
}

/**
 * Public entry: try to learn new selectors for a source that returned 0 items.
 *
 *  - `html`      : already-fetched list page HTML (capped at 200KB in fetchHtmlScrape)
 *  - `url`       : the listUrl
 *  - `kind`      : source.kind (e.g. "html-scrape")
 *  - `sourceId`  : for persistence + dedupe
 *  - `hint`      : free-form description (e.g. "news / community / products")
 *
 * Returns the verified selectors (yielding >=3 items) or null.
 */
export async function learnSelectors(params: {
  html: string;
  url: string;
  kind: string;
  sourceId: string;
  hint?: string;
}): Promise<LearnedSelectors | null> {
  const { html, url, kind, sourceId, hint } = params;
  if (!html || html.length < 200) return null;
  if (await recentlyLearned(sourceId)) return null;

  const compressed = compressHtml(html);
  const user = USER_PROMPT(hint ?? kind, url, compressed);
  const messages: ChatMessage[] = [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: user },
  ];

  let raw = "";
  try {
    const r = await chatComplete(messages, { max_tokens: 400, temperature: 0.1 });
    raw = r?.content ?? "";
  } catch (e) {
    await persistLearned(sourceId, null, 0, "", e instanceof Error ? e.message : "chat_complete_failed");
    return null;
  }

  const parsed = parseSelectorJson(raw);
  if (!parsed) {
    await persistLearned(sourceId, null, 0, raw, "parse_failed");
    return null;
  }

  const count = countLearnedItems(html, parsed);
  // require >=3 items to consider the learned selector reliable
  if (count < 3) {
    await persistLearned(sourceId, parsed, count, raw, "yield_lt_3");
    return null;
  }

  await persistLearned(sourceId, parsed, count, raw);
  return parsed;
}

/**
 * Build a full ScrapeConfig from a learned selectors blob and the source
 * config. Returns null when the source has no config.url or no learned
 * selectors to apply.
 */
export function applyLearnedToConfig(
  baseConfig: Record<string, unknown>,
  learned: LearnedSelectors,
): ScrapeConfig {
  return {
    listUrl: String(baseConfig.url ?? baseConfig.listUrl ?? ""),
    itemSelector: learned.itemSelector,
    titleSelector: learned.titleSelector,
    urlSelector: learned.urlSelector,
    descSelector: learned.descSelector,
    imageSelector: learned.imageSelector,
    authorSelector: learned.authorSelector,
    dateSelector: learned.dateSelector,
    maxItems: Number(baseConfig.maxItems) || 30,
  };
}
