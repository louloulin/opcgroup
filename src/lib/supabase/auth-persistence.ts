import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Capacitor App mode session persistence.
 *
 * In WebView, cookies are unreliable (Android WebView doesn't share them,
 * iOS WKWebView Cookie sync is delayed). Instead we use localStorage-backed
 * Supabase auth with auto token refresh.
 */

/**
 * Restore a previously persisted session on App cold start.
 * Called once during client initialization in Capacitor mode.
 */
export async function restoreSession(client: SupabaseClient): Promise<void> {
  if (typeof window === "undefined") return;

  try {
    const { data } = await client.auth.getSession();
    if (data.session) {
      // Session is already valid (restored from localStorage by Supabase)
      return;
    }

    // No valid session — check for stored refresh token
    // Supabase's persistSession already handles this; getSession above
    // would have triggered auto-refresh if a refresh_token was stored.
    // Nothing more to do.
  } catch {
    // Session restore failed — user will need to log in again
  }
}

/**
 * Persist session tokens after sign-in/sign-up.
 * Called from auth flow callbacks in Capacitor mode.
 */
export async function persistSessionAfterAuth(
  client: SupabaseClient,
): Promise<void> {
  const { data } = await client.auth.getSession();
  if (!data.session) return;

  const { access_token, refresh_token } = data.session;
  if (typeof window !== "undefined") {
    // Supabase client auto-persists via the storage adapter we configured.
    // Explicit persist is a safety net.
    window.localStorage.setItem(
      "sb-session",
      JSON.stringify({ access_token, refresh_token }),
    );
  }
}

/**
 * Clear persisted session on sign-out.
 */
export function clearSession(): void {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem("sb-session");
    // Supabase also stores tokens at its own keys; signOut() handles those.
  }
}
