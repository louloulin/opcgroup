import Papa from "papaparse";
import type { RawItem } from "../normalize";

/**
 * Fetch a CSV file and map columns to RawItem[].
 * config: { titleField, urlField, summaryField?, authorField?, dateField?, hasHeader? }
 */
export async function fetchCsv(url: string, config: Record<string, string> = {}): Promise<RawItem[]> {
  const {
    titleField = "title",
    urlField = "url",
    summaryField = "summary",
    authorField = "author",
    dateField = "date",
  } = config;
  const r = await fetch(url, { headers: { "User-Agent": "OPC-Group-Agent/1.0" } });
  if (!r.ok) throw new Error(`fetchCsv: ${r.status}`);
  const text = await r.text();
  const parsed = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: true });
  return parsed.data.map((row) => ({
    title: (row[titleField] || "").trim(),
    url: (row[urlField] || "").trim(),
    summary: (row[summaryField] || "").trim(),
    excerpt: (row[summaryField] || "").trim().slice(0, 500),
    author: row[authorField]?.trim() || undefined,
    published_at: row[dateField]?.trim() || undefined,
    raw_text: JSON.stringify(row).slice(0, 50_000),
    raw_json: row,
  })).filter((i) => i.title && i.url);
}
