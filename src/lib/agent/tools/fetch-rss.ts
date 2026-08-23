import Parser from "rss-parser";
import type { RawItem } from "../normalize";
import type { ExtractedAsset } from "@/mastra/tools/extract-assets";

type AnyItem = Record<string, unknown> & {
  enclosure?: { url?: string; type?: string; length?: number };
  "media:thumbnail"?: { $?: { url?: string } } | Array<{ $?: { url?: string } }>;
  "media:content"?: { $?: { url?: string; type?: string } } | Array<{ $?: { url?: string; type?: string } }>;
  image?: { href?: string } | string;
};

function pickEnclosures(item: AnyItem, sourceUrl: string): ExtractedAsset[] {
  const out: ExtractedAsset[] = [];
  const seen = new Set<string>();
  const add = (url: string | undefined, type: "image" | "video" | "audio" | "file", mime?: string) => {
    if (!url) return;
    let abs: string;
    try { abs = new URL(url, sourceUrl).toString(); } catch { return; }
    if (seen.has(abs)) return;
    seen.add(abs);
    out.push({ asset_type: type, url: abs, mime, sha256: "" }); // sha256 filled by orchestrator
  };

  // <enclosure url="..." type="image/jpeg" />
  const enc = item.enclosure;
  if (enc?.url) {
    const mime = enc.type || "";
    if (mime.startsWith("image/")) add(enc.url, "image", mime);
    else if (mime.startsWith("video/")) add(enc.url, "video", mime);
    else if (mime.startsWith("audio/")) add(enc.url, "audio", mime);
    else add(enc.url, "file", mime);
  }

  // <media:thumbnail url="..." /> or <media:content url="..." medium="image" />
  const thumbs = Array.isArray(item["media:thumbnail"]) ? item["media:thumbnail"] : item["media:thumbnail"] ? [item["media:thumbnail"]] : [];
  for (const t of thumbs) add(t?.$?.url, "image");

  const media = Array.isArray(item["media:content"]) ? item["media:content"] : item["media:content"] ? [item["media:content"]] : [];
  for (const m of media) {
    const url = m?.$?.url;
    const mime = m?.$?.type || "";
    if (!url) continue;
    if (mime.startsWith("image/")) add(url, "image", mime);
    else if (mime.startsWith("video/")) add(url, "video", mime);
    else if (mime.startsWith("audio/")) add(url, "audio", mime);
    else add(url, "image", mime);
  }

  // <image><url>...</url></image>  or  <image href="...">
  const img = item.image;
  if (typeof img === "string") add(img, "image");
  else if (img && typeof img === "object" && "href" in img && img.href) add(img.href, "image");
  return out;
}

export async function fetchRss(url: string, maxItems = 30): Promise<RawItem[]> {
  const parser = new Parser({ timeout: 10_000 });
  const feed = await parser.parseURL(url);
  return (feed.items || []).slice(0, maxItems).map((it) => {
    const item = it as unknown as AnyItem;
    let assets = pickEnclosures(item, url);
    // Also peek at content HTML for og:image / twitter:image / first <img> so blogs
    // that publish full HTML in <content:encoded> get multi-modal coverage.
    const html = typeof item.content === "string" ? item.content : "";
    if (html) {
      const ogMatch = html.match(/<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)["\']/i)
        || html.match(/<meta[^>]+content=["\']([^"\']+)["\'][^>]+property=["\']og:image["\']/i);
      if (ogMatch?.[1]) {
        try {
          const abs = new URL(ogMatch[1], url).toString();
          if (!assets.some((a) => a.url === abs)) {
            assets.push({ asset_type: "image", url: abs, sha256: "" });
          }
        } catch { /* ignore */ }
      }
      if (assets.length === 0) {
        const imgMatch = html.match(/<img[^>]+src=["\']([^"\']+)["\']/i);
        if (imgMatch?.[1]) {
          try {
            const abs = new URL(imgMatch[1], url).toString();
            assets.push({ asset_type: "image", url: abs, sha256: "" });
          } catch { /* ignore */ }
        }
      }
    }
    return {
      title: (it.title || "").trim(),
      url: (it.link || "").trim(),
      summary: (it.contentSnippet || it.summary || "").trim(),
      excerpt: ((it.contentSnippet || it.summary || "").trim()).slice(0, 500),
      author: (it.creator || it.author || "").trim() || undefined,
      published_at: it.isoDate || it.pubDate || undefined,
      raw_text: html.slice(0, 50_000),
      raw_json: { ...(item as Record<string, unknown>), assets } as Record<string, unknown>,
    } satisfies RawItem;
  }).filter((i) => i.title && i.url);
}
