/**
 * Next.js RSC Flight payload scraper for opcquan.com.
 *
 * The entire HTML page is one big RSC-escaped string. The data we want
 * (e.g. `initialPlazaUsers`) sits at the top level of the embedded JSON
 * object, surrounded by RSC escape characters. We:
 *
 *   1. RSC-unescape the WHOLE HTML in one pass
 *   2. regex-search for `"<dataKey>":[` in the unescaped text
 *   3. find the matching `]` with a depth counter
 *   4. JSON.parse the slice
 *   5. map to RawItem
 *
 * This is robust to the exact escape pattern used by opcquan because
 * after unescapeRsc() the array appears in the standard JSON form.
 */
import type { RawItem } from "../normalize";

export type FlightConfig = {
  url: string;
  /** RSC top-level key, e.g. "initialPlazaUsers" */
  dataKey: string;
  mapping: {
    title: string;
    summary?: string;
    image?: string;
    author?: string;
    /** Treat item[field] as an absolute URL */
    urlField?: string;
    /** Otherwise URL = `${baseUrl}${urlPrefix}${item[urlPathField]}` */
    urlPrefix?: string;
    urlPathField?: string;
  };
  baseUrl?: string;
  maxItems?: number;
};

const UA = "OPC-Group-Agent/1.0 (+https://opc.group/bot)";

/**
 * RSC-unescape a JS string literal. Order matters: literal backslashes
 * are replaced with a sentinel first, then all the common escapes are
 * collapsed, and the sentinel is turned back into a single backslash.
 */
function unescapeRsc(s: string): string {
  return s
    .replace(/\\\\/g, "\u0001")
    .replace(/\\"/g, '"')
    .replace(/\\n/g, "\n")
    .replace(/\\t/g, "\t")
    .replace(/\\r/g, "\r")
    .replace(/\\u([0-9a-fA-F]{4})/g, (_m, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\\//g, "/")
    .replace(/\u0001/g, "\\");
}

/**
 * Find the matching `]` for a `[` at position `start` in plain JSON
 * text. Honors nested brackets, objects, and string literals (incl.
 * backslash-escaped quotes inside strings).
 */
function sliceJsonArray(json: string, start: number): string | null {
  let arrDepth = 0;
  let objDepth = 0;
  let i = start;
  let inString = false;
  while (i < json.length) {
    const c = json[i];
    if (inString) {
      if (c === "\\") {
        if (json[i + 1] === "u" && i + 6 <= json.length) { i += 6; continue; }
        i += 2;
        continue;
      }
      if (c === '"') { inString = false; i++; continue; }
      i++;
      continue;
    }
    if (c === '"') { inString = true; i++; continue; }
    if (c === "[") arrDepth++;
    else if (c === "{") objDepth++;
    else if (c === "]") {
      arrDepth--;
      if (arrDepth === 0) return json.slice(start, i + 1);
    }
    else if (c === "}") objDepth--;
    i++;
  }
  return null;
}

/**
 * Find the array that follows the top-level key `dataKey` in the
 * RSC-unescaped HTML. We escape-quote the key, look for `"key":[`, and
 * bracket-balance forward.
 */
function extractArrayAfterKey(html: string, dataKey: string): unknown[] | null {
  // Unescape the whole document. The RSC payload is one big escaped
  // string; after this step, all the JSON inside becomes regular JSON.
  const unescaped = unescapeRsc(html);
  const re = new RegExp(`"${dataKey}":\\s*\\[`, "g");
  let m: RegExpExecArray | null;
  while ((m = re.exec(unescaped)) !== null) {
    const arrStart = m.index + m[0].length - 1; // points at `[`
    const sliced = sliceJsonArray(unescaped, arrStart);
    if (!sliced) continue;
    try {
      const parsed = JSON.parse(sliced);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // try next match
    }
  }
  return null;
}

function getStr(obj: unknown, field: string | undefined): string | undefined {
  if (!field) return undefined;
  const v = (obj as Record<string, unknown>)[field];
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
  return undefined;
}

export async function fetchFlight(config: FlightConfig): Promise<RawItem[]> {
  const max = Math.min(config.maxItems || 50, 200);
  const base = config.baseUrl || new URL(config.url).origin;

  const r = await fetch(config.url, {
    headers: { "User-Agent": UA },
    redirect: "follow",
  });
  if (!r.ok) throw new Error(`fetchFlight: ${r.status} ${r.statusText}`);
  const html = await r.text();

  const arr = extractArrayAfterKey(html, config.dataKey);
  if (!arr || arr.length === 0) {
    throw new Error(`fetchFlight: dataKey "${config.dataKey}" not found in ${config.url}`);
  }

  const out: RawItem[] = [];
  for (let i = 0; i < Math.min(arr.length, max); i++) {
    const obj = arr[i];
    if (typeof obj !== "object" || obj === null) continue;

    const title = getStr(obj, config.mapping.title) || "Untitled";
    const summary = getStr(obj, config.mapping.summary);
    const image = getStr(obj, config.mapping.image);
    const author = getStr(obj, config.mapping.author);

    let url = config.url;
    const direct = getStr(obj, config.mapping.urlField);
    if (direct) {
      url = direct.startsWith("http") ? direct : `${base}${direct}`;
    } else if (config.mapping.urlPathField) {
      const pathVal = getStr(obj, config.mapping.urlPathField);
      if (pathVal) {
        const prefix = config.mapping.urlPrefix || "/";
        url = `${base}${prefix}${pathVal}`;
      }
    }

    out.push({
      url,
      title,
      summary: summary || "",
      excerpt: summary || "",
      image: image || "",
      author: author || undefined,
    });
  }
  return out;
}
