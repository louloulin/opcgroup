import { createClient } from "@supabase/supabase-js";
import { readFileSync, existsSync } from "fs";
import { randomBytes } from "crypto";

const envPath = new URL("../.env.local", import.meta.url);
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, "utf-8").split("\n")) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)\s*=\s*(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const client = createClient(url, key, { auth: { persistSession: false } });

const tables = ["communities", "products", "news", "radar_issues", "radar_items", "events", "tools", "venues"];
const out = {};
for (const t of tables) {
  const { count, error } = await client.from(t).select("*", { count: "exact", head: true });
  out[t] = error ? `ERR ${error.message}` : count;
}
console.log("row counts:", JSON.stringify(out));

const { data: sample } = await client.from("communities").select("id,name,city").limit(3);
console.log("sample communities:", sample);

const fingerprint = "smoke-" + randomBytes(8).toString("hex");
const { error: rpcErr } = await client.rpc("record_search", {
  p_query: "smoke-test",
  p_source: "smoke",
  p_result_count: 3,
  p_fingerprint: fingerprint,
});
console.log("rpc record_search:", rpcErr ? `ERR ${rpcErr.message}` : "OK", "(fingerprint=" + fingerprint + ")");

const { count: searchCount } = await client.from("search_history").select("*", { count: "exact", head: true });
console.log("search_history rows after RPC:", searchCount);

const { data: venues } = await client.from("venues").select("id,name,city,type").limit(3);
console.log("sample venues:", venues);
