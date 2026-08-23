import "./_env";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/database.types";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "http://127.0.0.1:54321";
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!key) { console.error("✗ SUPABASE_SERVICE_ROLE_KEY not set"); process.exit(1); }
const supabase = createClient<Database>(url, key, { auth: { persistSession: false } });
(async () => {
  const { data: sources } = await supabase.from("data_sources").select("id, name, kind, enabled, last_run_at, last_run_status, last_run_items").order("created_at");
  const { data: runs } = await supabase.from("agent_runs").select("id, source_id, started_at, finished_at, status, items_fetched, items_persisted, items_deduped, error").order("started_at", { ascending: false }).limit(20);
  const { count: pending } = await supabase.from("review_queue").select("id", { count: "exact", head: true }).eq("status", "pending");
  console.log("--- sources ---");
  console.log(sources);
  console.log("--- recent runs ---");
  console.log(runs);
  console.log("--- pending review count ---");
  console.log(pending);
})();
