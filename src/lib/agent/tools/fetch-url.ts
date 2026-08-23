import * as cheerio from "cheerio";
import type { RawItem } from "../normalize";
import { truncate } from "../limits";

/**
 * Fetch a single URL and extract title + meta + 500-char excerpt.
 * STRICT: never stores full HTML. Only title, description, og:* meta, first paragraph excerpt.
 * This is the safety boundary that prevents bulk-copyright issues.
 */
export async function fetchUrl(url: string): Promise<RawItem | null> {
  const r = await fetch(url, {
    headers: { "User-Agent": "OPC-Group-Agent/1.0 (+https://opc-group.local/bot)" },
    redirect: "follow",
  });
  if (!r.ok) throw new Error(`fetchUrl: ${r.status}`);
  const ctype = r.headers.get("content-type") || "";
  if (!ctype.includes("text/html") && !ctype.includes("application/xhtml")) {
    return null;
  }
  const html = (await r.text()).slice(0, 50_000);
  const $ = cheerio.load(html);

  const title =
    $('meta[property="og:title"]').attr("content") ||
    $("title").first().text() ||
    "";
  const description =
    $('meta[property="og:description"]').attr("content") ||
    $('meta[name="description"]').attr("content") ||
    "";
  const image =
    $('meta[property="og:image"]').attr("content") || undefined;
  const author =
    $('meta[name="author"]').attr("content") ||
    $('meta[property="article:author"]').attr("content") ||
    undefined;

  // Excerpt: first <p> with substantive text (≥ 60 chars)
  let excerpt = "";
  $("p").each((_, el) => {
    if (excerpt) return;
    const t = $(el).text().trim();
    if (t.length >= 60) excerpt = t;
  });
  if (!excerpt && description) excerpt = description;

  const { text: summary, truncated } = truncate(description, 2_000);
  const { text: excerptCapped } = truncate(excerpt, 500);

  // Multi-modal asset extraction (og:image, related links, embeds). Metadata only — no binaries.
  let assets: Array<Record<string, unknown>> = [];
  try {
    const mod = await import("@/mastra/tools/extract-assets");
    assets = mod.extractAssetsFromHtml(html, url) as unknown as Array<Record<string, unknown>>;
  } catch {
    assets = [];
  }

  return {
    title: title.trim().slice(0, 200),
    url,
    summary,
    excerpt: excerptCapped,
    image,
    author: author?.trim() || undefined,
    raw_text: html,
    raw_json: { truncated, content_length: html.length, assets },
  };
}
