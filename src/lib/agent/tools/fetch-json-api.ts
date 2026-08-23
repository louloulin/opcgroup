import type { RawItem } from "../normalize";

/**
 * Fetch a JSON API and map fields to RawItem[] using a config.
 * config: { path?: string, titleField?: string, urlField?: string,
 *           summaryField?: string, imageField?: string, authorField?: string,
 *           dateField?: string, maxItems?: number }
 */
export async function fetchJsonApi(url: string, config: Record<string, string | number> = {}): Promise<RawItem[]> {
  const {
    path = "",
    titleField = "title",
    urlField = "url",
    summaryField = "summary",
    imageField = "image",
    authorField = "author",
    dateField = "published_at",
    maxItems = 30,
  } = config;
  const r = await fetch(url, { headers: { "User-Agent": "OPC-Group-Agent/1.0" } });
  if (!r.ok) throw new Error(`fetchJsonApi: ${r.status}`);
  const data = await r.json();
  const list: unknown[] = path
    ? (data as Record<string, unknown>)?.[path] as unknown[] || []
    : (Array.isArray(data) ? data : []);
  return (list as Array<Record<string, unknown>>).slice(0, Number(maxItems)).map((it) => ({
    title: String(it[titleField] || "").trim(),
    url: String(it[urlField] || "").trim(),
    summary: String(it[summaryField] || "").trim(),
    excerpt: String(it[summaryField] || "").trim().slice(0, 500),
    image: it[imageField] ? String(it[imageField]) : undefined,
    author: it[authorField] ? String(it[authorField]) : undefined,
    published_at: it[dateField] ? String(it[dateField]) : undefined,
    raw_text: JSON.stringify(it).slice(0, 50_000),
    raw_json: it,
  })).filter((i) => i.title && i.url);
}
