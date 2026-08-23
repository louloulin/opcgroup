/**
 * Asset extraction utilities.
 * Pairs with `agent-self-learning-platform` OpenSpec change.
 *
 * Extract og:image, related links, and enclosures from raw HTML.
 * Returns metadata-only records (URL + SHA-256); binary is NOT downloaded.
 */
import { createHash } from "crypto";
import * as cheerio from "cheerio";

export type ExtractedAsset = {
  asset_type: "image" | "link" | "embed" | "file" | "audio" | "video";
  url: string;
  text?: string;
  mime?: string;
  sha256: string;
  width?: number;
  height?: number;
};

function sha(url: string): string {
  return createHash("sha256").update(url).digest("hex").slice(0, 32);
}

export function extractAssetsFromHtml(html: string, sourceUrl: string): ExtractedAsset[] {
  const $ = cheerio.load(html);
  const out: ExtractedAsset[] = [];
  const seen = new Set<string>();

  // og:image
  const og = $('meta[property="og:image"]').attr("content");
  if (og) {
    const abs = new URL(og, sourceUrl).toString();
    if (!seen.has(abs)) { seen.add(abs); out.push({ asset_type: "image", url: abs, sha256: sha(abs) }); }
  }

  // twitter:image
  const tw = $('meta[name="twitter:image"]').attr("content");
  if (tw) {
    const abs = new URL(tw, sourceUrl).toString();
    if (!seen.has(abs)) { seen.add(abs); out.push({ asset_type: "image", url: abs, sha256: sha(abs) }); }
  }

  // First <article> or main <img> if no og:image
  if (!og && !tw) {
    $("article img, main img").each((_, el) => {
      if (out.filter((a) => a.asset_type === "image").length >= 3) return;
      const src = $(el).attr("src");
      if (!src) return;
      const abs = new URL(src, sourceUrl).toString();
      if (seen.has(abs)) return;
      seen.add(abs);
      const w = Number($(el).attr("width")) || undefined;
      const h = Number($(el).attr("height")) || undefined;
      out.push({ asset_type: "image", url: abs, sha256: sha(abs), width: w, height: h });
    });
  }

  // Related / source links (heuristic: rel=author|canonical|alternate)
  $("a[rel]").each((_, el) => {
    const rel = ($(el).attr("rel") || "").toLowerCase();
    if (!/(author|canonical|alternate|related|prev|next)/.test(rel)) return;
    const href = $(el).attr("href");
    if (!href) return;
    const abs = new URL(href, sourceUrl).toString();
    if (seen.has(abs)) return;
    seen.add(abs);
    out.push({ asset_type: "link", url: abs, text: $(el).text().trim().slice(0, 200), sha256: sha(abs) });
  });

  // Embeds (audio / video / pdf)
  $('audio source, video source, iframe[src$=".pdf"], a[href$=".pdf"]').each((_, el) => {
    const src = $(el).attr("src") || $(el).attr("href");
    if (!src) return;
    const abs = new URL(src, sourceUrl).toString();
    if (seen.has(abs)) return;
    seen.add(abs);
    const tag = el.tagName.toLowerCase();
    const asset_type: ExtractedAsset["asset_type"] =
      tag === "audio" ? "audio" :
      tag === "video" ? "video" :
      abs.endsWith(".pdf") ? "file" :
      "embed";
    out.push({ asset_type, url: abs, mime: $(el).attr("type") || undefined, sha256: sha(abs) });
  });

  return out;
}
