import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const server = await createServerSupabase();
  if (server) {
    await server.auth.signOut();
  }
  const url = new URL(req.url);
  const redirectTo = url.searchParams.get("redirect") || "/";
  return NextResponse.redirect(new URL(redirectTo, req.url));
}
