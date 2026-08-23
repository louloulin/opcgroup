/**
 * GET /api/auth/wechat/callback?code=…&state=…
 *
 * Step 2 of the WeChat Open Platform authorization-code flow. Exchanges the
 * code for an access token, fetches userinfo, and creates an auth.users row
 * (since v1 doesn't bind to an existing user) plus a user_identities row
 * tagged `method=wechat`. The user is then redirected to /profile.
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { exchangeWeChatCode, fetchWeChatUserInfo, readWeChatConfig, deriveWeChatDidWeb } from "@/lib/identity/wechat";
import { getAdminClient } from "@/lib/supabase/admin";
import { logError } from "@/lib/observability/log";

export const dynamic = "force-dynamic";

const STATE_COOKIE = "opc_wechat_state";

export async function GET(req: Request): Promise<NextResponse> {
  const config = readWeChatConfig();
  if (!config) {
    return NextResponse.json({ error: "WeChat OAuth not configured" }, { status: 503 });
  }

  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state) {
    return NextResponse.json({ error: "Missing code or state" }, { status: 400 });
  }

  const cookieStore = await cookies();
  const expected = cookieStore.get(STATE_COOKIE)?.value;
  if (!expected || expected !== state) {
    return NextResponse.json({ error: "State mismatch" }, { status: 400 });
  }
  cookieStore.delete(STATE_COOKIE);

  const admin = getAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Service unavailable" }, { status: 503 });
  }

  let token;
  try {
    token = await exchangeWeChatCode({ config, code });
  } catch (e) {
    logError("auth/wechat/token", e instanceof Error ? e : new Error(String(e)));
    return NextResponse.json({ error: "WeChat token exchange failed" }, { status: 502 });
  }

  let userInfo;
  try {
    userInfo = await fetchWeChatUserInfo({ accessToken: token.access_token, openid: token.openid });
  } catch (e) {
    logError("auth/wechat/userinfo", e instanceof Error ? e : new Error(String(e)));
    return NextResponse.json({ error: "WeChat userinfo fetch failed" }, { status: 502 });
  }

  // Idempotent: look up by unionid (stable across apps under same unionid
  // mechanism), fall back to a deterministic email-shaped key.
  const stableKey = `wechat:${userInfo.unionid ?? token.openid}`;
  const pseudoEmail = `${userInfo.unionid ?? token.openid}@wechat.opcgroup.cn`;

  const { data: existing } = await admin
    .from("user_identities" as never)
    .select("user_id, id")
    .eq("method" as never, "wechat")
    .eq("metadata->>wechat_key" as never, stableKey)
    .limit(1);
  let userId: string | null = (existing as unknown as Array<{ user_id: string }> | null)?.[0]?.user_id ?? null;

  if (!userId) {
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email: pseudoEmail,
      email_confirm: true,
      user_metadata: {
        wechat_nickname: userInfo.nickname,
        wechat_unionid: userInfo.unionid ?? null,
        wechat_openid: token.openid,
      },
    });
    if (createErr || !created?.user) {
      logError("auth/wechat/createUser", createErr ?? new Error("unknown"), { stableKey });
      return NextResponse.json({ error: "User provisioning failed" }, { status: 500 });
    }
    userId = created.user.id;
  }

  const did = deriveWeChatDidWeb(url.host, userId);
  const now = new Date().toISOString();

  const { error: upsertErr } = await admin
    .from("user_identities" as never)
    .upsert(
      {
        user_id: userId,
        did,
        method: "wechat",
        is_primary: false,
        verified_at: now,
        metadata: {
          wechat_key: stableKey,
          wechat_openid: token.openid,
          wechat_unionid: userInfo.unionid ?? null,
          wechat_nickname: userInfo.nickname,
          wechat_headimgurl: userInfo.headimgurl ?? null,
        },
      } as never,
      { onConflict: "user_id,did", ignoreDuplicates: false },
    );

  if (upsertErr) {
    logError("auth/wechat/upsertIdentity", upsertErr, { userId });
    return NextResponse.json({ error: "Identity upsert failed" }, { status: 500 });
  }

  // Promote primary if user has none yet.
  const { data: primaries } = await admin
    .from("user_identities" as never)
    .select("id")
    .eq("user_id" as never, userId)
    .eq("is_primary" as never, true)
    .limit(1);
  if (!((primaries as unknown as unknown[]) ?? []).length) {
    const { data: ours } = await admin
      .from("user_identities" as never)
      .select("id")
      .eq("user_id" as never, userId)
      .eq("did" as never, did)
      .limit(1);
    const id = (ours as unknown as Array<{ id: string }> | null)?.[0]?.id;
    if (id) await admin.from("user_identities" as never).update({ is_primary: true } as never).eq("id" as never, id);
  }

  return NextResponse.redirect(new URL("/profile", `${url.protocol}//${url.host}`), { status: 302 });
}