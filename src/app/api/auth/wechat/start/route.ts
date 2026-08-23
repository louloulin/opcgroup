/**
 * GET /api/auth/wechat/start
 *
 * Step 1 of the WeChat Open Platform authorization-code flow. Mints a CSRF
 * `state` cookie, then 302s to the WeChat authorize endpoint. Returns 503
 * when WECHAT_APPID / WECHAT_SECRET are not configured so the UI can hide
 * the "Bind WeChat" button.
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { buildWeChatAuthorizeUrl, readWeChatConfig } from "@/lib/identity/wechat";

export const dynamic = "force-dynamic";

const STATE_COOKIE = "opc_wechat_state";
const STATE_TTL_SECONDS = 600;

function randomState(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function GET(req: Request): Promise<NextResponse> {
  const config = readWeChatConfig();
  if (!config) {
    return NextResponse.json({ error: "WeChat OAuth not configured" }, { status: 503 });
  }

  const url = new URL(req.url);
  const host = url.host;
  const callbackUrl = new URL("/api/auth/wechat/callback", `${url.protocol}//${host}`).toString();
  const state = randomState();

  const cookieStore = await cookies();
  cookieStore.set(STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: url.protocol === "https:",
    maxAge: STATE_TTL_SECONDS,
    path: "/",
  });

  const redirect = buildWeChatAuthorizeUrl({ config, redirectUri: callbackUrl, state });
  return NextResponse.redirect(redirect, { status: 302 });
}