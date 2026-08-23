import * as cheerio from "cheerio";
import { createHash } from "crypto";
import type { RawItem } from "../normalize";
import type { AnyNode as DomAnyNode } from "domhandler";
import type { ExtractedAsset } from "@/mastra/tools/extract-assets";

/**
 * 通用 HTML scrape 抓取器（config 驱动，cheerio 选择器）
 *
 * config 形状：
 * {
 *   listUrl: string,                     // 入口页 URL
 *   itemSelector: string,                // 列表项的 CSS 选择器
 *   titleSelector?: string,              // 默认取 <a> 文字
 *   urlSelector?: string,                // 默认取 <a href>
 *   descSelector?: string,
 *   imageSelector?: string,
 *   authorSelector?: string,
 *   dateSelector?: string,
 *   detail?: {                           // 可选：进入详情页拿更多信息
 *     urlTemplate?: string,              // 默认直接用 urlSelector 拿到的 URL
 *     bodySelector?: string,
 *     imageSelector?: string,
 *   },
 *   maxItems?: number,
 *   userAgent?: string,
 *   baseUrl?: string,                    // 相对 URL 拼接
 * }
 *
 * 真实场景：opcquan.com 广场的 /projects/[name]-[id] 链接、产品列表
 */
export type ScrapeConfig = {
  listUrl: string;
  itemSelector: string;
  titleSelector?: string;
  urlSelector?: string;
  descSelector?: string;
  imageSelector?: string;
  authorSelector?: string;
  dateSelector?: string;
  detail?: {
    bodySelector?: string;
    imageSelector?: string;
    extraSelectors?: Record<string, string>;
  };
  maxItems?: number;
  userAgent?: string;
  baseUrl?: string;
};

const UA = "OPC-Group-Agent/1.0 (+https://opc.group/bot)";

function absUrl(href: string, base: string): string {
  try {
    return new URL(href, base).toString();
  } catch {
    return href;
  }
}

function textOf($: cheerio.CheerioAPI, el: DomAnyNode, sel?: string): string {
  const $el = sel ? $(el).find(sel).first() : $(el);
  return $el.text().replace(/\s+/g, " ").trim();
}

function attrOf(
  $: cheerio.CheerioAPI,
  el: DomAnyNode,
  sel: string | undefined,
  attr: string,
  base: string,
): string {
  const $el = sel ? $(el).find(sel).first() : $(el);
  const v = $el.attr(attr) || "";
  if (!v) return "";
  return absUrl(v, base);
}

function dateOf($: cheerio.CheerioAPI, el: DomAnyNode, sel?: string): string | undefined {
  const $el = sel ? $(el).find(sel).first() : $(el);
  const dt = $el.attr("datetime");
  if (dt) return dt;
  const t = $el.text().trim();
  return t || undefined;
}

export async function fetchHtmlScrape(config: ScrapeConfig): Promise<RawItem[]> {
  if (!config?.listUrl || !config?.itemSelector) {
    throw new Error("fetchHtmlScrape: listUrl + itemSelector are required");
  }
  const max = Math.min(config.maxItems || 30, 100);
  const base = config.baseUrl || config.listUrl;
  const headers = { "User-Agent": config.userAgent || UA };

  // 1. 拉列表页
  const r = await fetch(config.listUrl, { headers, redirect: "follow" });
  if (!r.ok) throw new Error(`fetchHtmlScrape: ${r.status} ${r.statusText}`);
  const html = (await r.text()).slice(0, 200_000);
  const $ = cheerio.load(html);

  // 2. 收集 item + 链接
  const items: RawItem[] = [];
  const seen = new Set<string>();
  $(config.itemSelector).each((_, el) => {
    if (items.length >= max) return;
    const $el = $(el);
    const title = textOf($, el, config.titleSelector).slice(0, 200);
    const url = attrOf($, el, config.urlSelector, "href", base);
    if (!title || !url) return;
    if (seen.has(url)) return;
    seen.add(url);
    const desc = textOf($, el, config.descSelector).slice(0, 500);
    const image = attrOf($, el, config.imageSelector, "src", base) || undefined;
    const author = textOf($, el, config.authorSelector) || undefined;
    const published_at = dateOf($, el, config.dateSelector);
    items.push({
      title,
      url,
      summary: desc,
      excerpt: desc,
      image,
      author,
      published_at,
      raw_text: $.html($el).slice(0, 5000),
      raw_json: { listUrl: config.listUrl, scrapedAt: new Date().toISOString() },
    });
  });



  // List-page asset extraction (og:image + first N <a>/<img>) — metadata only.
  try {
    const mod = await import("@/mastra/tools/extract-assets");
    const listAssets = mod.extractAssetsFromHtml(html, config.listUrl) as ExtractedAsset[];
    for (const item of items) {
      (item.raw_json as Record<string, unknown>).list_assets = listAssets.slice(0, 20);
    }
  } catch { /* ignore */ }

  // 3. 可选：进入详情页拿正文/图片
  if (config.detail && items.length > 0) {
    for (const item of items) {
      try {
        const dr = await fetch(item.url, { headers, redirect: "follow" });
        if (!dr.ok) continue;
        const ctype = dr.headers.get("content-type") || "";
        if (!ctype.includes("text/html")) continue;
        const dhtml = (await dr.text()).slice(0, 200_000);
        const d$ = cheerio.load(dhtml);
        if (config.detail.bodySelector) {
          const body = d$(config.detail.bodySelector).text().replace(/\s+/g, " ").trim();
          if (body.length > (item.excerpt?.length || 0)) {
            item.summary = body.slice(0, 2000);
            item.excerpt = body.slice(0, 500);
            item.raw_text = dhtml.slice(0, 50_000);
          }
        }
        if (config.detail.imageSelector) {
          const img = d$(config.detail.imageSelector).first().attr("src");
          if (img) item.image = absUrl(img, item.url);
        }
        // Multi-modal asset extraction from detail page (metadata only)
        try {
          const mod = await import("@/mastra/tools/extract-assets");
          const assets = mod.extractAssetsFromHtml(dhtml, item.url) as ExtractedAsset[];
          (item.raw_json as Record<string, unknown>).assets = assets;
        } catch {
          (item.raw_json as Record<string, unknown>).assets = [];
        }
        // extra selectors -> raw_json
        if (config.detail.extraSelectors) {
          for (const [key, sel] of Object.entries(config.detail.extraSelectors)) {
            const v = d$(sel).text().replace(/\s+/g, " ").trim();
            (item.raw_json as Record<string, unknown>)[key] = v.slice(0, 500);
          }
        }
      } catch {
        // ignore detail failures
      }
    }
  }

  // 4. 标记 raw_json url hash（用于 dedupe）
  for (const item of items) {
    (item.raw_json as Record<string, unknown>).url_hash = createHash("sha256")
      .update(item.url)
      .digest("hex")
      .slice(0, 32);
  }
  return items;
}
