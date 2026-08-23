import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

let _client: ReturnType<typeof createClient<Database>> | null = null;

/**
 * Service-role Supabase client. Bypasses RLS — use ONLY in server contexts
 * (server actions, route handlers, scripts). Never expose to the browser.
 */
export function getAdminClient() {
  if (_client) return _client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  _client = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return _client;
}
