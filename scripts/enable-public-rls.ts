import "./_env";
import { createClient } from "@supabase/supabase-js";
import { appendFileSync } from "fs";
const LOG = "/tmp/rls.log";
function log(line: string) { appendFileSync(LOG, `${new Date().toISOString()} ${line}\n`); }

// We need to execute DDL. Supabase JS client doesn't have exec, but we can use
// PostgREST's stored procedure convention or use the pg_graphql. Instead let's
// use the supabase_admin's raw SQL via a stored proc named 'exec_sql' if it exists.
// Otherwise we need to use the Supabase dashboard SQL editor manually.

// First check if exec_sql exists
async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  
  // Try to call exec_sql
  const { data, error } = await admin.rpc('exec_sql' as any, { sql: 'SELECT 1' } as any);
  console.log('exec_sql test:', data, 'err:', error?.message);
  if (error) {
    console.log('\nNeed to enable public read via Supabase dashboard SQL editor.');
    console.log('Suggested SQL:');
    console.log(`
-- Enable public read on all content tables
ALTER TABLE news ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public read news" ON news;
CREATE POLICY "public read news" ON news FOR SELECT USING (true);

ALTER TABLE products ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public read products" ON products;
CREATE POLICY "public read products" ON products FOR SELECT USING (true);

ALTER TABLE communities ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public read communities" ON communities;
CREATE POLICY "public read communities" ON communities FOR SELECT USING (true);

ALTER TABLE events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public read events" ON events;
CREATE POLICY "public read events" ON events FOR SELECT USING (true);

ALTER TABLE tools ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public read tools" ON tools;
CREATE POLICY "public read tools" ON tools FOR SELECT USING (true);

ALTER TABLE venues ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public read venues" ON venues;
CREATE POLICY "public read venues" ON venues FOR SELECT USING (true);

ALTER TABLE radar_issues ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public read radar_issues" ON radar_issues;
CREATE POLICY "public read radar_issues" ON radar_issues FOR SELECT USING (true);
    `);
  }
}
main().catch(e => { console.error(e); process.exit(1); });
