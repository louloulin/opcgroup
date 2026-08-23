import { createBrowserClient } from "@supabase/ssr";
import { createClient as createVanillaClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isCapacitor } from "./platform";
import { restoreSession } from "./auth-persistence";

let _client: SupabaseClient<Database> | null = null;
let _error = false;

export function createClient(): SupabaseClient<Database> | null {
  if (_error) return null;
  if (_client) return _client;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key || url === "your_project_url" || key === "your_anon_key") {
    _error = true;
    return null;
  }

  try {
    if (isCapacitor()) {
      _client = createVanillaClient<Database>(url, key, {
        auth: {
          storage: {
            getItem: (k) => {
              if (typeof window !== "undefined") return window.localStorage.getItem(k);
              return null;
            },
            setItem: (k, v) => {
              if (typeof window !== "undefined") window.localStorage.setItem(k, v);
            },
            removeItem: (k) => {
              if (typeof window !== "undefined") window.localStorage.removeItem(k);
            },
          },
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
      });
      restoreSession(_client);
    } else {
      _client = createBrowserClient<Database>(url, key);
    }
    return _client;
  } catch {
    _error = true;
    return null;
  }
}

export function resetClient(): void {
  _client = null;
  _error = false;
}
