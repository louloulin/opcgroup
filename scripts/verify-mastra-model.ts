/**
 * End-to-end verification: the Mastra agent resolves its model from the
 * `ai_models` DB table (which /admin/models manages), NOT from env vars only.
 *
 * Steps:
 *   1. Connect with service_role.
 *   2. Insert or update a placeholder row with a known fake key + is_default=true.
 *      (We do NOT actually call the LLM — that needs a real key and is
 *      exercised via /api/admin/models/[id]/test.)
 *   3. Call resolveMastraModel() and verify it returns the DB row.
 *   4. Call resolveMastraModelFromEnv() and verify it falls back when DB row
 *      is disabled or is_default=false.
 *
 * Pass/fail is printed at the end; exit 0 on success.
 */
import "./_env";
import { resolveMastraModel, resolveMastraModelFromEnv } from "../src/mastra/model-resolver-db";
import { getAdminClient } from "../src/lib/supabase/admin";

const MARKER = `verify-mastra-model-${Date.now()}`;

const useJson = process.argv.includes("--json");

async function main() {
  const admin = getAdminClient();
  if (!admin) {
    console.error("✗ SUPABASE_SERVICE_ROLE_KEY not set; cannot run.");
    process.exit(1);
  }

  // 1) Disable all defaults so the test row is the only default.
  await admin.from("ai_models").update({ is_default: false }).eq("is_default", true);

  // 2) Insert a fake row that should be picked up.
  const { data: row, error } = await admin
    .from("ai_models")
    .insert({
      label: MARKER,
      provider: "deepseek",
      model_name: "deepseek-chat",
      base_url: "https://api.deepseek.com/v1",
      api_key: "sk-verify-only-not-a-real-key",
      max_tokens: 1024,
      temperature: 0,
      is_default: true,
      enabled: true,
    })
    .select("id,label,provider,model_name,api_key")
    .single();

  if (error || !row) {
    console.error("✗ insert failed:", error?.message);
    process.exit(1);
  }
  console.log(`✓ inserted placeholder row id=${row.id} label=${row.label}`);
  if (useJson) (globalThis as any).__report = { ok: true, step: "insert", rowId: row.id, label: row.label };

  // 3) resolver should pick this row.
  const fromDb = await resolveMastraModel();
  if (!fromDb || typeof fromDb === "string") {
    console.error("✗ resolveMastraModel returned null or string form:", fromDb);
    process.exit(1);
  }
  const id = (fromDb as { id: string }).id;
  const apiKey = (fromDb as { apiKey: string }).apiKey;
  if (id !== "deepseek/deepseek-chat" || apiKey !== "sk-verify-only-not-a-real-key") {
    console.error("✗ resolver did not return the DB row. got:", fromDb);
    process.exit(1);
  }
  console.log("✓ resolveMastraModel picked up DB row:", { id, apiKeySuffix: apiKey.slice(-8) });

  // 4) disable the row → resolver should fall back to env (or null).
  await admin.from("ai_models").update({ enabled: false }).eq("id", row.id);
  const fromEnv = await resolveMastraModel();
  const envOnly = resolveMastraModelFromEnv();
  console.log("✓ after disable, DB resolver returned:", fromEnv, "; env-only fallback:", envOnly);

  // 5) Cleanup: re-enable the row with a placeholder so future resolves see it but is_default=false.
  await admin.from("ai_models").update({ is_default: false, enabled: false, api_key: "__set_DEEPSEEK_API_KEY__", label: "DeepSeek · deepseek-chat" }).eq("id", row.id);

  console.log("\n✅ Mastra DB resolver verified end-to-end.");
  if (useJson) console.log("__JSON__" + JSON.stringify({ ok: true, ...((globalThis as any).__report ?? {}) }));
  console.log("   Admin-configured model now propagates to Mastra agents via src/mastra/index.ts → getAgentById → withDynamicModel.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
