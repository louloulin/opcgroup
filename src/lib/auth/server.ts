import { cache } from "react";
import { createServerSupabase } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";

export type AdminUser = {
  id: string;
  email: string;
  role: "admin" | "editor" | "viewer";
  display_name: string | null;
};

/**
 * Read the current authenticated user from Supabase Auth and resolve
 * the role row from public.users. Returns null when:
 *  - Supabase env not configured
 *  - no auth session
 *  - no matching public.users row (i.e. not provisioned)
 *
 * The lookup is cached per-request via React `cache` to avoid hammering
 * the DB inside RSC.
 */
export const getCurrentUser = cache(async (): Promise<AdminUser | null> => {
  const server = await createServerSupabase();
  if (!server) return null;

  const { data: authData } = await server.auth.getUser();
  const authUser = authData.user;
  if (!authUser?.email) return null;

  // Use the admin client to bypass RLS for the role lookup.
  // service_role has full access and is server-only.
  const admin = getAdminClient();
  if (!admin) return null;

  const { data: profile } = await admin
    .from("users")
    .select("id,email,role,display_name")
    .eq("id", authUser.id)
    .maybeSingle();

  if (!profile) return null;
  return profile as AdminUser;
});

/**
 * Gate helper for server actions / route handlers. Throws when the
 * caller is not signed in. Optionally enforce a minimum role.
 */
export async function requireUser(minRole: "viewer" | "editor" | "admin" = "viewer"): Promise<AdminUser> {
  const u = await getCurrentUser();
  if (!u) {
    throw new AuthError("not_authenticated");
  }
  if (minRole === "admin" && u.role !== "admin") {
    throw new AuthError("insufficient_role");
  }
  if (minRole === "editor" && u.role !== "admin" && u.role !== "editor") {
    throw new AuthError("insufficient_role");
  }
  return u;
}

export class AuthError extends Error {
  constructor(public reason: "not_authenticated" | "insufficient_role" | "server_misconfigured") {
    super(reason);
  }
}
