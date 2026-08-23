const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "http://127.0.0.1:54321";
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!key) {
  console.error("✗ NEXT_PUBLIC_SUPABASE_ANON_KEY not set");
  process.exit(1);
}

async function rpc<T = unknown>(name: string, args: Record<string, unknown> = {}): Promise<T | null> {
  const r = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: key!, Authorization: `Bearer ${key}` },
    body: JSON.stringify(args),
  });
  if (!r.ok) throw new Error(`${name} → ${r.status}: ${await r.text()}`);
  const text = await r.text();
  return text ? (JSON.parse(text) as T) : null;
}

async function table(name: string): Promise<unknown[]> {
  const r = await fetch(`${url}/rest/v1/${name}?select=*&limit=1000`, {
    headers: { apikey: key!, Authorization: `Bearer ${key}` },
  });
  if (!r.ok) throw new Error(`${name} → ${r.status}`);
  return r.json();
}

async function assertMin(name: string, min: number) {
  const rows = await table(name);
  if (rows.length < min) {
    console.error(`✗ ${name}: ${rows.length} < ${min}`);
    process.exit(1);
  }
  console.log(`✓ ${name}: ${rows.length}`);
}

async function main() {
  console.log("Smoke testing", url);
  await assertMin("communities", 15);
  await assertMin("products", 6);
  await assertMin("news", 5);
  await assertMin("radar_issues", 3);

  const fp = "smoke" + Date.now();

  const likes = await rpc<number>("like_product", {
    p_product_id: "1",
    p_fingerprint: fp,
  });
  console.log("✓ like_product:", likes);
  if (!likes || likes < 1) process.exit(1);

  await rpc("record_search", {
    p_query: "smoke",
    p_source: "smoke",
    p_result_count: 1,
    p_fingerprint: fp,
  });
  console.log("✓ record_search");

  await rpc("record_community_view", {
    p_community_id: "shenzhen-e-opc",
    p_fingerprint: fp,
  });
  console.log("✓ record_community_view");

  await rpc("record_news_view", {
    p_news_id: "1",
    p_fingerprint: fp,
  });
  console.log("✓ record_news_view");

  await rpc("record_radar_view", {
    p_issue_id: "radar-32",
    p_fingerprint: fp,
  });
  console.log("✓ record_radar_view");

  const regId = await rpc<string>("submit_registration", {
    p_name: "Smoke",
    p_phone: "13800000000",
    p_email: "smoke@test.com",
    p_identity_type: "独立开发者",
    p_business_type: "SaaS/软件",
    p_project_name: "smoke",
    p_description: "smoke test",
  });
  console.log("✓ submit_registration:", regId);
  if (!regId) process.exit(1);

  console.log("\n✅ All smoke checks passed.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
