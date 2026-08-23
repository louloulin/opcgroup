/**
 * AI Agent orchestrator. Pure async function — callable from CLI, cron, or HTTP.
 * Given a sourceId, fetches, normalizes, dedupes, truncates, and writes to extracted_items + review_queue.
 */
import { createHash } from "crypto";
import { getAdminClient } from "../supabase/admin";
// All fetch implementations live in src/mastra/tools/* (single source of truth
// for both the batch Orchestrator and the LLM-bound Agent). The legacy
// src/lib/agent/tools/* files are kept temporarily as the actual implementations
// and re-exported by the mastra tool files.
import { fetchRss } from "@/mastra/tools/fetch-rss";
import { fetchJsonApi } from "@/mastra/tools/fetch-json-api";
import { fetchCsv } from "@/mastra/tools/fetch-csv";
import { fetchUrl } from "@/mastra/tools/fetch-url";
import { fetchHtmlScrape, type ScrapeConfig } from "@/mastra/tools/fetch-html-scrape";
import { fetchFlight, type FlightConfig } from "@/mastra/tools/fetch-flight";
import { learnSelectors } from "@/mastra/tools/learn-selector";
import { normalizeWithLLM } from "./providers/llm";
import { truncate, MAX_RAW_TEXT_CHARS, DEDUPE_WINDOW_DAYS } from "./limits";
import type { RawItem } from "./normalize";
import { createHash as _hash } from "crypto";
import { runCuratorPipeline, type CuratorResult } from "./curator-pipeline";
import pLimit from "p-limit";

/**
 * Persist one agent_memory row. Best-effort — never throws.
 */
async function recordAgentMemory(row: {
  source_id: string;
  attempt: number;
  selector?: string | null;
  selector_history?: unknown[];
  result_kind: string;
  items_fetched?: number;
  items_persisted?: number;
  duration_ms?: number;
  error_message?: string | null;
}): Promise<void> {
  const admin = getAdminClient();
  if (!admin) return;
  try {
    await (admin.from("agent_memory") as any).insert({
      ...row,
      selector_history: row.selector_history ?? [],
      error_message: row.error_message ?? null,
    });
  } catch (e) {
    console.warn("[orchestrator] agent_memory insert failed:", e instanceof Error ? e.message : e);
  }
}

/**
 * Selector mutation candidate list — for self-learning on zero-result runs.
 */
function mutateSelector(source: { id: string; config: Record<string, string>; kind: string }, attempt: number): string | null {
  const candidates = source.config.selector_candidates;
  if (!candidates) return null;
  const list = candidates.split(",").map((s) => s.trim()).filter(Boolean);
  if (list.length === 0) return null;
  return list[(attempt - 1) % list.length];
}

/**
 * The config field each kind reads its "selector" from. Only html-scrape has
 * a CSS-selector that benefits from rotation; rss/json-api/csv/flight use URL
 * / dataKey instead. Centralising the mapping prevents the rotation from
 * silently writing to a field the fetch tool ignores.
 */
function selectorFieldForKind(kind: string): "itemSelector" | "selector" | null {
  if (kind === "html-scrape") return "itemSelector";
  // Other kinds do not consume a CSS selector; rotation is a no-op for them.
  return null;
}

function getActiveSelector(kind: string, config: Record<string, string>): string | null {
  const f = selectorFieldForKind(kind);
  if (!f) return null;
  return config[f] ?? config.selector ?? null;
}

function setActiveSelector(kind: string, config: Record<string, string>, value: string): void {
  const f = selectorFieldForKind(kind);
  if (!f) return;
  config[f] = value;
  // Mirror to `.selector` for legacy consumers (agent_memory.selector column
  // and any UI that still reads `config.selector`). Safe because both refer
  // to the same value at any point in time.
  config.selector = value;
}

/**
 * Persist extracted_assets rows for a freshly persisted item.
 */
async function persistItemAssets(itemId: string, rawJson: unknown): Promise<void> {
  const admin = getAdminClient();
  if (!admin) return;
  // Merge asset arrays from BOTH detail-page (raw_json.assets) and list-page
  // (raw_json.list_assets) scraping. Dedup by URL.
  const rj = rawJson as { assets?: unknown; list_assets?: unknown } | null;
  const detail = Array.isArray(rj?.assets) ? rj.assets : [];
  const list = Array.isArray(rj?.list_assets) ? rj.list_assets : [];
  type Raw = { asset_type?: string; url?: string; text?: string; mime?: string; sha256?: string; width?: number; height?: number };
  const merged: Raw[] = [];
  const seen = new Set<string>();
  for (const a of [...detail, ...list] as Raw[]) {
    if (!a?.url) continue;
    if (seen.has(a.url)) continue;
    seen.add(a.url);
    merged.push(a);
  }
  if (merged.length === 0) return;
  try {
    await (admin.from("extracted_assets") as any).insert(
      merged.map((a) => ({
        item_id: itemId,
        asset_type: a.asset_type ?? "file",
        url: a.url,
        text: a.text ?? null,
        mime: a.mime ?? null,
        sha256: a.sha256 && a.sha256.length > 0
          ? a.sha256
          : _hash("sha256").update(a.url ?? "").digest("hex").slice(0, 32),
        width: a.width ?? null,
        height: a.height ?? null,
      })),
    );
  } catch (e) {
    console.warn("[orchestrator] extracted_assets insert failed:", e instanceof Error ? e.message : e);
  }
}

/**
 * Health check: if a source has >= N empty/timeouts in last 7 days, auto-disable.
 * Returns true when the source was disabled.
 */
async function maybeAutoDisable(sourceId: string): Promise<boolean> {
  const admin = getAdminClient();
  if (!admin) return false;
  try {
    const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
    const { count } = await admin
      .from("agent_memory" as never)
      .select("id", { count: "exact", head: true })
      .eq("source_id", sourceId)
      .in("result_kind", ["empty", "timeout"])
      .gte("learned_at", since);
    if ((count ?? 0) >= 10) {
      await admin.from("data_sources").update({
        enabled: false,
        last_error: "auto-disabled: 10 failures in 7 days",
      }).eq("id", sourceId);
      await recordAgentMemory({
        source_id: sourceId,
        attempt: 0,
        result_kind: "auto_disabled",
        error_message: "auto-disabled: 10 failures in 7 days",
      });
      return true;
    }
    return false;
  } catch (e) {
    console.warn("[orchestrator] maybeAutoDisable failed:", e instanceof Error ? e.message : e);
    return false;
  }
}


type RunResult = {
  ok: boolean;
  source_id: string;
  fetched: number;
  persisted: number;
  deduped: number;
  truncated: number;
  duration_ms: number;
  error?: string;
};

async function fetchForSource(source: { id: string; kind: string; config: Record<string, string> }): Promise<RawItem[]> {
  const { kind, config } = source;
  if (kind === "rss") return fetchRss(config.url, Number(config.maxItems) || 30);
  if (kind === "json-api") return fetchJsonApi(config.url, config as Record<string, string>);
  if (kind === "csv") return fetchCsv(config.url, config);
  if (kind === "flight") return fetchFlight(config as unknown as FlightConfig);
  if (kind === "html-scrape") return fetchHtmlScrape(config as unknown as ScrapeConfig);
  if (kind === "url-quote") {
    const item = await fetchUrl(config.url);
    return item ? [item] : [];
  }
  throw new Error(`Unknown source kind: ${kind}`);
}

function urlHash(url: string): string {
  return createHash("sha256").update(url ?? "").digest("hex").slice(0, 32);
}

/**
 * Best-effort update of `data_sources` last_run_* fields. Never throws —
 * a schema/RLS mismatch must not break the run.
 */
async function recordSourceRun(
  admin: ReturnType<typeof getAdminClient>,
  sourceId: string,
  result: RunResult,
): Promise<void> {
  if (!admin) return;
  try {
    const { error } = await admin.from("data_sources").update({
      last_run_at: new Date().toISOString(),
      last_run_status: result.ok ? "ok" : "failed",
      last_run_items: result.persisted,
      last_error: result.ok ? null : (result.error ?? "no_persisted_items"),
    }).eq("id", sourceId);
    if (error) {
      console.warn(`[orchestrator] data_sources update failed for ${sourceId}: ${error.message}`);
    }
  } catch (e) {
    console.warn(`[orchestrator] data_sources update threw for ${sourceId}:`, e instanceof Error ? e.message : e);
  }
}

/**
 * Shape we need from each row returned by admin.from("data_sources").select("*").
 * Loose because data_sources schema is owned by Supabase migrations.
 */
type OrchestratorSource = {
  id: string;
  kind: string;
  config: Record<string, string>;
  target_type: string;
};

/**
 * Run a single source end-to-end: fetch → normalize → curator → dedupe → persist.
 * Extracted so runAgent() can dispatch many of these in parallel with p-limit.
 * Each call gets its own agent_runs row (runId) and dedup window, so concurrent
 * execution is safe — writes never collide on the same row.
 */
async function runOneSource(
  admin: ReturnType<typeof getAdminClient>,
  source: OrchestratorSource,
  triggeredBy: "cron" | "manual" | "script",
): Promise<RunResult> {
  // Defensive guard: runAgent() already checks, but the type system doesn't
  // know that, so we re-check here to narrow admin from `T | null` to `T`
  // and silence 6 downstream "admin is possibly null" errors.
  if (!admin) throw new Error("Supabase admin client not configured");
  const started = Date.now();
  const runId = crypto.randomUUID();
  await admin.from("agent_runs").insert({
    id: runId,
    source_id: source.id,
    status: "running",
    llm_provider: triggeredBy,
  });

  let result: RunResult = {
    ok: false,
    source_id: source.id,
    fetched: 0,
    persisted: 0,
    deduped: 0,
    truncated: 0,
    duration_ms: 0,
  };

  try {
    // Selector self-learning: previous selector may have rotted.
    //   Attempts 1-3: rotate through config.selector_candidates (cheap, no LLM)
    //   Attempt 4:    fetch HTML once, ask LLM to infer new selectors,
    //                 persist to data_sources.config.selectors_learned,
    //                 then retry the fetch with the learned selector.
    let attemptNo = 1;
    let raws: RawItem[] = [];
    for (; attemptNo <= 3; attemptNo++) {
      raws = await fetchForSource(source as { id: string; kind: string; config: Record<string, string> });
      if (raws.length > 0) break;
      const nextSel = mutateSelector(source as { id: string; config: Record<string, string>; kind: string }, attemptNo + 1);
      await recordAgentMemory({
        source_id: source.id,
        attempt: attemptNo,
        selector: getActiveSelector(source.kind, source.config as Record<string, string>),
        result_kind: "empty",
        items_fetched: 0,
      });
      if (!nextSel) break;
      setActiveSelector(source.kind, source.config as Record<string, string>, nextSel);
    }

    // Attempt 4: LLM-based selector self-learning (html-scrape only, and only when no LLM-free rotation worked)
    if (raws.length === 0 && source.kind === "html-scrape" && process.env.LLM_PROVIDER !== "none") {
      try {
        const listUrl = String((source.config as Record<string, string>).url ?? (source.config as Record<string, string>).listUrl ?? "");
        if (listUrl) {
          const UA = "OPC-Group-Agent/1.0 (+https://opc.group/bot)";
          const lr = await fetch(listUrl, {
            headers: { "User-Agent": UA },
            redirect: "follow",
            signal: AbortSignal.timeout(20_000),
          });
          if (lr.ok) {
            const html = (await lr.text()).slice(0, 200_000);
            const learned = await learnSelectors({
              html,
              url: listUrl,
              kind: "html-scrape",
              sourceId: source.id,
              hint: (source.config as Record<string, string>).selector ?? undefined,
            });
            if (learned) {
              setActiveSelector(source.kind, source.config as Record<string, string>, learned.itemSelector);
              (source.config as Record<string, string>).titleSelector = learned.titleSelector ?? "";
              (source.config as Record<string, string>).urlSelector = learned.urlSelector ?? "";
              attemptNo = 4;
              raws = await fetchForSource(source);
            }
          }
        }
      } catch (e) {
        console.warn(`[orchestrator] selector-learner attempt failed for ${source.id}:`, e instanceof Error ? e.message : e);
      }
    }
    result.fetched = raws.length;

    // Compute dedupe window
    const since = new Date(Date.now() - DEDUPE_WINDOW_DAYS * 24 * 3600 * 1000).toISOString();
    const { data: existing } = await admin
      .from("extracted_items")
      .select("url_hash")
      .gte("created_at", since);
    const seen = new Set((existing || []).map((e) => e.url_hash));

    // Probe once per run: do we have the curator columns migrated?
    const persistCurator = await hasCuratorColumns(admin);

    let persisted = 0, deduped = 0, truncated = 0;

    for (const raw of raws) {
      const hash = urlHash(raw.url);
      if (seen.has(hash)) {
        deduped++;
        continue;
      }
      seen.add(hash);

      const normalized = await normalizeWithLLM(raw);

      // --- Curator pipeline: score / classify / semantic dedupe ---
      const curator: CuratorResult = await runCuratorPipeline(
        {
          title: normalized.title,
          summary: normalized.summary,
          excerpt: normalized.excerpt,
          url: raw.url,
          image: normalized.image,
          author: normalized.author,
          published_at: normalized.published_at,
        },
        source.target_type,
      );

      // Curator dropped: low quality, audit + skip
      if (curator.decision === "drop") {
        await recordAgentMemory({
          source_id: source.id,
          attempt: attemptNo,
          result_kind: "curator_drop",
          items_fetched: 0,
          error_message: `score=${curator.score} reasons=${curator.scoreReasons.slice(0, 3).join(",")}`,
        });
        continue;
      }

      const { text: raw_text, truncated: wasTrunc } = truncate(normalized.raw_text || "", MAX_RAW_TEXT_CHARS);
      if (wasTrunc) truncated++;

      const ins = await admin.from("extracted_items").insert({
        source_id: source.id,
        run_id: runId,
        target_type: curator.target_type,
        url: raw.url,
        url_hash: hash,
        ...(persistCurator
          ? {
              quality_score: curator.score,
              curator_decision: curator.decision,
              curator_tags: curator.tags,
              bucket: curator.target_type,
              dedup_match_id: curator.dedup_match_id ?? null,
              dedup_similarity: curator.dedup_similarity ?? null,
              curator_reason: curator.dedup_reason || `score=${curator.score} tags=${curator.tags.join(",")}`,
            }
          : {}),
        title: normalized.title,
        summary: normalized.summary,
        excerpt: normalized.excerpt,
        image: normalized.image,
        author: normalized.author,
        published_at: normalized.published_at,
        raw_text,
        raw_json: normalized.raw_json as any,
        normalized_json: normalized as any,
        truncated: wasTrunc,
        status: "pending_review",
      }).select("id").single();

      if (ins.error) {
        // surface the real reason in the agent run record so silent failures
        // never go unnoticed again.
        console.warn(`[orchestrator] extracted_items.insert failed for ${source.id} url=${raw.url}: ${ins.error.code} ${ins.error.message}`);
        await recordAgentMemory({
          source_id: source.id,
          attempt: attemptNo,
          result_kind: "curator_insert_failed",
          error_message: ins.error.message,
        });
        try {
          await admin.from("agent_runs").update({ error: `insert failed: ${ins.error.message}` }).eq("id", runId);
        } catch {}
        continue;
      }

      // Audit: log curator decision for this item
      await recordAgentMemory({
        source_id: source.id,
        attempt: attemptNo,
        result_kind: curator.decision === "dedupe" ? "curator_dedupe" : "curator_keep",
        items_fetched: 0,
        error_message: curator.decision === "dedupe"
          ? `deduped: ${curator.dedup_match_url ? `vector_url=${curator.dedup_match_url}` : `match=${curator.dedup_match_id ?? "?"}`} similarity=${curator.dedup_similarity?.toFixed(3) ?? "?"} method=${curator.dedup_reason ?? "?"}`
          : `score=${curator.score} bucket=${curator.target_type} tags=${curator.tags.join(",")}`,
      });

      // Persist multi-modal assets (image/link/embed) for this newly inserted item.
      await persistItemAssets(ins.data.id, normalized.raw_json);

      // Deduped items skip review queue but still count in deduped metric
      if (curator.decision === "dedupe") {
        deduped++;
        continue;
      }

      // Skip if this extracted_item already has a pending review
      const { data: existing } = await admin.from("review_queue")
        .select("id")
        .eq("extracted_item_id", ins.data.id)
        .eq("status", "pending")
        .maybeSingle();
      if (existing) continue;

      await admin.from("review_queue").insert({
        extracted_item_id: ins.data.id,
        target_type: curator.target_type,
        status: "pending",
      });

      persisted++;
    }

    result = {
      ...result,
      ok: true,
      persisted,
      deduped,
      truncated,
      duration_ms: Date.now() - started,
    };

    await admin.from("agent_runs").update({
      status: persisted > 0 ? "success" : "partial",
      finished_at: new Date().toISOString(),
      items_fetched: result.fetched,
      items_persisted: result.persisted,
      items_deduped: result.deduped,
      items_truncated: result.truncated,
      duration_ms: result.duration_ms,
    }).eq("id", runId);

    // Self-learning: log success + check auto-disable threshold
    await recordAgentMemory({
      source_id: source.id,
      attempt: attemptNo,
      selector: getActiveSelector(source.kind, source.config as Record<string, string>),
      result_kind: persisted > 0 ? "success" : "partial",
      items_fetched: result.fetched,
      items_persisted: persisted,
      duration_ms: result.duration_ms,
    });
    await maybeAutoDisable(source.id);
  } catch (e) {
    result.error = e instanceof Error ? e.message : String(e);
    result.duration_ms = Date.now() - started;
    result.ok = false;

    // Self-learning: log failure memory + retry-with-mutation will be handled on next cron tick
    await recordAgentMemory({
      source_id: source.id,
      attempt: 0,
      result_kind: /timeout/i.test(result.error) ? "timeout" : "parse_error",
      items_fetched: 0,
      duration_ms: result.duration_ms,
      error_message: result.error,
    });
    try {
      await admin.from("agent_runs").update({
        status: "failed",
        finished_at: new Date().toISOString(),
        error: result.error,
        duration_ms: result.duration_ms,
      }).eq("id", runId);
    } catch (innerE) {
      console.warn(`[orchestrator] failed to record agent_runs failure for ${source.id}:`, innerE);
    }
  }

  // Always record on the data_sources row so /admin/sources + cron can see it.
  await recordSourceRun(admin, source.id, result);

  return result;
}

export async function runAgent(
  sourceId?: string,
  triggeredBy: "cron" | "manual" | "script" = "script",
  options?: { concurrency?: number },
): Promise<RunResult[]> {
  const admin = getAdminClient();
  if (!admin) throw new Error("Supabase admin client not configured");

  // Fetch enabled sources
  let q = admin.from("data_sources").select("*").eq("enabled", true);
  if (sourceId) q = q.eq("id", sourceId);
  const { data: sources, error: srcErr } = await q;
  if (srcErr) throw new Error(srcErr.message);
  if (!sources || sources.length === 0) return [];

  // Concurrent dispatch with bounded parallelism.
  // Default 8 in flight: matches the 8 source kinds currently in production
  // (rss, json-api, csv, url, html-scrape, flight, …) and stays well under the
  // Vercel serverless 120s ceiling for a single /api/admin/agent/run call.
  // p-limit preserves the input array order, so `results` stays source-aligned
  // (index N corresponds to sources[N]) — caller code can rely on this.
  const limit = pLimit(options?.concurrency ?? 8);
  const results = await Promise.all(
    sources.map((source) =>
      limit(() => runOneSource(admin, source as OrchestratorSource, triggeredBy)),
    ),
  );
  return results;
}

/**
 * Cache: whether the extracted_items table has the curator columns.
 * Probed once per process by issuing a 0-row SELECT with a wildcard column.
 * If absent, the orchestrator still runs curator in-memory but skips persisting
 * curator fields (logs a one-time warning).
 */
let _curatorColumnsAvailable: boolean | null = null;
async function hasCuratorColumns(admin: ReturnType<typeof getAdminClient>): Promise<boolean> {
  if (_curatorColumnsAvailable !== null) return _curatorColumnsAvailable;
  if (!admin) { _curatorColumnsAvailable = false; return false; }
  try {
    // Issue a 0-row LIMIT query selecting the new column. If the column is
    // missing, PostgREST may return:
    //   - PGRST204: schema-cache miss (column exists, cache stale)
    //   - 42703  : PostgreSQL "column does not exist" (column truly missing)
    // Both must be treated as "curator not migrated".
    const { error } = await admin.from("extracted_items").select("quality_score").limit(0);
    const missing = error && (
      error.code === "PGRST204" ||
      error.code === "42703"   ||
      /Could not find the .* column/i.test(error.message ?? "") ||
      /column .* does not exist/i.test(error.message ?? "")
    );
    if (missing) {
      _curatorColumnsAvailable = false;
      console.warn("[orchestrator] curator columns not migrated. Apply supabase/migrations/20260625000003_curator_columns.sql to persist curator decisions.");
      return false;
    }
    _curatorColumnsAvailable = true;
    return true;
  } catch {
    _curatorColumnsAvailable = false;
    return false;
  }
}
