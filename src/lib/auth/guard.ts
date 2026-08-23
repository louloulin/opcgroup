import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/lib/database.types";

export type AuthedUser = {
  id: string;
  email: string | null;
  isAdmin: boolean;
};

const ADMIN_EMAILS_ENV = "OPC_ADMIN_EMAILS";

function getAdminEmails(): Set<string> {
  const raw = process.env[ADMIN_EMAILS_ENV];
  if (!raw) return new Set();
  return new Set(raw.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean));
}

/**
 * requireUser(req) — returns the authenticated user or a 401 NextResponse.
 * Callers MUST pattern-match: `const guard = await requireUser(req); if (guard instanceof NextResponse) return guard;`
 */
export async function requireUser(req: Request): Promise<AuthedUser | NextResponse> {
  const cookieStore = await cookies();
  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (toSet) => {
          try {
            toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // ignore in Server Components
          }
        },
      },
    },
  );
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const email = data.user.email?.toLowerCase() ?? null;
  const adminEmails = getAdminEmails();
  return {
    id: data.user.id,
    email,
    isAdmin: email !== null && adminEmails.has(email),
  };
}

/**
 * requireAdmin(req) — returns the authenticated user only if they are listed in
 * OPC_ADMIN_EMAILS (comma-separated). Otherwise returns a 401 or 403 response.
 */
export async function requireAdmin(req: Request): Promise<AuthedUser | NextResponse> {
  const guard = await requireUser(req);
  if (guard instanceof NextResponse) return guard;
  if (!guard.isAdmin) {
    return NextResponse.json({ error: "Admin only" }, { status: 403 });
  }
  return guard;
}

export function clientIp(req: Request): string | null {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]?.trim() ?? null;
  return req.headers.get("x-real-ip");
}