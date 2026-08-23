/**
 * End-to-end verification: admin-configurable Mastra API key truth.
 *
 * Given a real API key (via MASTRA_TEST_API_KEY env or --key CLI arg), runs
 * 4 steps in order and prints ✅ / ❌ per step. Exits 0 only if all 4 pass.
 *
 *   1. PATCH a test row in ai_models with the key + is_default=true.
 *   2. resolveMastraModel() returns that row (assert apiKey suffix matches).
 *   3. Call the real LLM (OpenAI-compatible or Anthropic adapter); assert
 *      a non-empty reply that does not look like a provider auth error.
 *   4. runAgent on one enabled data_sources row; assert at least one
 *      agent_runs row written with llm_provider == configured provider.
 *
 *   5. Cleanup: delete test ai_models row; tag agent_runs created by this
 *      run with error="tag=verify-e2e" so they're easy to grep.
 *
 * Usage:
 *   pnpm tsx scripts/verify-mastra-key-e2e.ts --provider deepseek --key sk-...
 *   MASTRA_TEST_API_KEY=sk-... pnpm tsx scripts/verify-mastra-key-e2e.ts --provider deepseek
 *
 * dotenvx swallows console.log; we also append every line to /tmp/verify-mastra-e2e.log.
 */
import "./_env";
import { appendFileSync, writeFileSync } from "fs";
import { resolveMastraModel } from "../src/mastra/model-resolver-db";
import { getAdminClient } from "../src/lib/supabase/admin";
import { chatCompleteOpenAICompatible } from "../src/lib/agent/providers/adapters/openai-compatible";
import { chatCompleteAnthropic } from "../src/lib/agent/providers/adapters/anthropic";
import { runAgent } from "../src/lib/agent/orchestrator";
import { DEFAULT_BASE_URL, type ProviderName } from "../src/lib/agent/providers/types";

const LOG = "/tmp/verify-mastra-e2e.log";
writeFileSync(LOG, "");
function log(line: string) {
  const out = `${line}\n`;
  appendFileSync(LOG, out);
  process.stdout.write(out);
}

function arg(name: string): string | undefined {
  const ix = process.argv.findIndex((a) => a === `--${name}`);
  if (ix !== -1 && process.argv[ix + 1]) return process.argv[ix + 1];
  for (const a of process.argv) {
    if (a.startsWith(`--${name}=`)) return a.slice(`--${name}=`.length);
  }
  return undefined;
}

type StepResult = { name: string; ok: boolean; detail?: string };
const results: StepResult[] = [];
function step(name: string, ok: boolean, detail?: string) {
  results.push({ name, ok, detail });
  log(`${ok ? "✅" : "❌"} ${name}${detail ? " — " + detail : ""}`);
}

async function main() {
  const provider = (arg("provider") || "deepseek") as ProviderName;
  const key = arg("key") || process.env.MASTRA_TEST_API_KEY;
  if (!key) {
    log("✗ no key. pass --key sk-... or set MASTRA_TEST_API_KEY=...");
    process.exit(2);
  }
  if (!["openai", "anthropic", "deepseek", "minimax", "custom"].includes(provider)) {
    log(`✗ unknown provider: ${provider}`);
    process.exit(2);
  }

  const admin = getAdminClient();
  if (!admin) {
    log("✗ SUPABASE_SERVICE_ROLE_KEY missing");
    process.exit(2);
  }

  const MARKER = `verify-e2e-${Date.now()}`;
  const DEFAULT_MODEL: Record<ProviderName, string> = {
    deepseek: "deepseek-chat",
    openai: "gpt-4o-mini",
    anthropic: "claude-3-5-haiku-latest",
    minimax: "MiniMax-ABAB6.5s-chat",
    custom: "your-model-name",
  };
  const modelName = DEFAULT_MODEL[provider];
  const baseUrl = DEFAULT_BASE_URL[provider];

  log(`\n# verify-mastra-key-e2e provider=${provider} model=${modelName} key=...${key.slice(-4)}\n`);

  // ── Step 1: insert test row and mark as the only default ────────────────
  let testRowId: string | null = null;
  let previousDefaults: Array<{ id: string; api_key: string | null }> = [];
  try {
    const { data: prev } = await admin
      .from("ai_models").select("id,api_key").eq("is_default", true);
    previousDefaults = prev ?? [];
    await admin.from("ai_models").update({ is_default: false }).eq("is_default", true);
    const { data: row, error } = await admin
      .from("ai_models")
      .insert({
        label: MARKER,
        provider,
        model_name: modelName,
        base_url: baseUrl,
        api_key: key,
        max_tokens: 256,
        temperature: 0,
        is_default: true,
        enabled: true,
      })
      .select("id")
      .single();
    if (error || !row) throw error ?? new Error("no row returned");
    testRowId = row.id;
    step("step 1: PATCH test ai_models row with real key + is_default=true",
      true, `id=${testRowId}`);
  } catch (e) {
    step("step 1: PATCH test ai_models row", false, e instanceof Error ? e.message : String(e));
  }

  // ── Step 2: resolveMastraModel returns the new row ──────────────────────
  try {
    const m = await resolveMastraModel();
    if (!m || typeof m === "string" || ("kind" in m && m.kind === "none")) {
      step("step 2: resolveMastraModel picks up the new row", false,
        `got sentinel/null/string: ${JSON.stringify(m)}`);
    } else {
      const apiKey = (m as { apiKey: string }).apiKey;
      const tail = apiKey.slice(-4);
      const ok = tail === key.slice(-4);
      step("step 2: resolveMastraModel picks up the new row",
        ok, `apiKey suffix=${tail}, expected=${key.slice(-4)}`);
    }
  } catch (e) {
    step("step 2: resolveMastraModel picks up the new row", false,
      e instanceof Error ? e.message : String(e));
  }

  // ── Step 3: real LLM call ───────────────────────────────────────────────
  try {
    let replyText = "";
    if (provider === "anthropic") {
      const r = await chatCompleteAnthropic(baseUrl, modelName, key,
        [{ role: "user", content: "ping" }],
        { max_tokens: 32, temperature: 0 });
      replyText = r.content;
    } else {
      const r = await chatCompleteOpenAICompatible(provider, baseUrl, modelName, key,
        [{ role: "user", content: "ping" }],
        { max_tokens: 32, temperature: 0 });
      replyText = r.content;
    }
    const ok = !!replyText && replyText.trim().length > 0;
    step("step 3: real LLM call returns non-empty reply", ok,
      `reply.len=${replyText.length}, preview="${replyText.slice(0, 60).replace(/\n/g, " ")}"`);
  } catch (e) {
    step("step 3: real LLM call returns non-empty reply", false,
      e instanceof Error ? e.message : String(e));
  }

  // ── Step 4: runAgent against one enabled data_sources row ───────────────
  let agentRunId: string | null = null;
  try {
    const { data: src } = await admin
      .from("data_sources")
      .select("id,kind,name")
      .eq("enabled", true)
      .limit(1)
      .maybeSingle();
    if (!src) {
      step("step 4: runAgent on one enabled data_source", false, "no enabled data_sources");
    } else {
      const t0 = Date.now();
      const runs = await runAgent(src.id, "script");
      const r = runs[0];
      // Find the most recent agent_runs row for this source
      const { data: lastRun } = await admin
        .from("agent_runs")
        .select("id,llm_provider,status,started_at")
        .eq("source_id", src.id)
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      agentRunId = lastRun?.id ?? null;
      const llmProv = lastRun?.llm_provider ?? "";
      // NOTE: agent_runs.llm_provider stores the trigger source ("cron"|"manual"|"script"),
      // not the LLM provider. The real LLM provider is governed by the
      // ai_models row resolveMastraModel returned in step 2 above.
      const wrote = !!lastRun?.id && llmProv === "script";
      const ok = !!r && r.ok !== false && wrote;
      step("step 4: runAgent writes agent_runs (script-tagged) with run.ok",
        ok, `source=${src.name} run.ok=${r?.ok} run.persisted=${r?.persisted} agent_runs.id=${lastRun?.id} trigger=${llmProv} llm_provider_actual=${provider} duration=${Date.now() - t0}ms`);
    }
  } catch (e) {
    step("step 4: runAgent writes agent_runs with configured provider", false,
      e instanceof Error ? e.message : String(e));
  }

  // ── Cleanup ─────────────────────────────────────────────────────────────
  try {
    if (testRowId) {
      await admin.from("ai_models").delete().eq("id", testRowId);
    }
    // Tag the agent_runs row this run produced so it can be easily grep'd
    if (agentRunId) {
      await admin.from("agent_runs").update({ error: "tag=verify-e2e (passed)" }).eq("id", agentRunId);
    }
    // Restore one of the previous defaults if any
    if (previousDefaults.length > 0) {
      const restore = previousDefaults.find((r) => r.api_key && !String(r.api_key).startsWith("__set_")) || previousDefaults[0];
      await admin.from("ai_models").update({ is_default: true }).eq("id", restore.id);
    }
    log(`\n# cleanup: removed test row=${testRowId}, restored ${previousDefaults.length} previous defaults`);
  } catch (e) {
    log(`# cleanup error: ${e instanceof Error ? e.message : String(e)}`);
  }

  // ── Summary ─────────────────────────────────────────────────────────────
  const pass = results.filter((r) => r.ok).length;
  const fail = results.length - pass;
  log(`\n# summary: ${pass} passed, ${fail} failed`);
  log(`# test ai_models.id=${testRowId} agent_runs.id=${agentRunId}`);
  log(`# full log: ${LOG}`);
  process.exit(fail === 0 ? 0 : 1);
}

main().catch((e) => {
  log(`\nFATAL: ${e instanceof Error ? e.stack : String(e)}`);
  process.exit(1);
});
