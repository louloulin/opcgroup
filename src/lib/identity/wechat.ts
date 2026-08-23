/**
 * WeChat Open Platform OAuth helpers.
 *
 * The flow we implement is the "snsapi_userinfo" authorization code flow:
 *   1. Client → /api/auth/wechat/start → 302 to WeChat authorize endpoint
 *   2. WeChat → /api/auth/wechat/callback?code=…&state=…
 *   3. Server exchanges code at /sns/oauth2/access_token, fetches /sns/userinfo,
 *      then upserts auth.users + user_identities and issues a Supabase session.
 *
 * This module deliberately does NOT depend on any WeChat SDK — the endpoints
 * are plain HTTPS GETs and the responses are JSON.
 */
import { parseDid } from "@/lib/identity/did";

export const WECHAT_AUTHORIZE = "https://open.weixin.qq.com/connect/oauth2/authorize";
export const WECHAT_TOKEN = "https://api.weixin.qq.com/sns/oauth2/access_token";
export const WECHAT_REFRESH = "https://api.weixin.qq.com/sns/oauth2/refresh_token";
export const WECHAT_USERINFO = "https://api.weixin.qq.com/sns/userinfo";

export type WeChatConfig = {
  appid: string;
  secret: string;
};

export type WeChatTokenResponse = {
  access_token: string;
  expires_in: number;
  refresh_token: string;
  openid: string;
  scope: string;
  unionid?: string;
  errcode?: number;
  errmsg?: string;
};

export type WeChatUserInfo = {
  openid: string;
  nickname: string;
  sex?: number;
  province?: string;
  city?: string;
  country?: string;
  headimgurl?: string;
  privilege?: string[];
  unionid?: string;
  errcode?: number;
  errmsg?: string;
};

/** Build the URL the browser should 302 to in /api/auth/wechat/start. */
export function buildWeChatAuthorizeUrl(args: {
  config: WeChatConfig;
  redirectUri: string;
  state: string;
  scope?: "snsapi_base" | "snsapi_userinfo";
}): string {
  const params = new URLSearchParams({
    appid: args.config.appid,
    redirect_uri: args.redirectUri,
    response_type: "code",
    scope: args.scope ?? "snsapi_userinfo",
    state: args.state,
  });
  // WeChat requires the literal "#wechat_redirect" fragment.
  return `${WECHAT_AUTHORIZE}?${params.toString()}#wechat_redirect`;
}

/** Exchange an authorization code for an access token. */
export async function exchangeWeChatCode(args: {
  config: WeChatConfig;
  code: string;
}): Promise<WeChatTokenResponse> {
  const url = new URL(WECHAT_TOKEN);
  url.searchParams.set("appid", args.config.appid);
  url.searchParams.set("secret", args.config.secret);
  url.searchParams.set("code", args.code);
  url.searchParams.set("grant_type", "authorization_code");

  const res = await fetch(url.toString(), { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`wechat token http ${res.status}`);
  const body = (await res.json()) as WeChatTokenResponse;
  if (body.errcode) throw new Error(`wechat token err ${body.errcode}: ${body.errmsg}`);
  return body;
}

/** Fetch the userinfo for an access_token + openid. */
export async function fetchWeChatUserInfo(args: {
  accessToken: string;
  openid: string;
}): Promise<WeChatUserInfo> {
  const url = new URL(WECHAT_USERINFO);
  url.searchParams.set("access_token", args.accessToken);
  url.searchParams.set("openid", args.openid);
  url.searchParams.set("lang", "zh_CN");
  const res = await fetch(url.toString(), { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`wechat userinfo http ${res.status}`);
  const body = (await res.json()) as WeChatUserInfo;
  if (body.errcode) throw new Error(`wechat userinfo err ${body.errcode}: ${body.errmsg}`);
  return body;
}

/**
 * Read WECHAT_APPID + WECHAT_SECRET from env. Returns null when either is
 * missing so callers can render a 503 with a friendly message instead of
 * attempting an OAuth flow that would just fail.
 */
export function readWeChatConfig(): WeChatConfig | null {
  const appid = process.env.WECHAT_APPID;
  const secret = process.env.WECHAT_SECRET;
  if (!appid || !secret) return null;
  return { appid, secret };
}

/**
 * Build the did:web that an OPC-managed WeChat identity resolves to. We
 * deliberately do not embed the unionid in the DID; the metadata jsonb
 * carries the unionid + openid separately so we can rotate either without
 * forcing a DID rebind.
 */
export function deriveWeChatDidWeb(host: string, userUuid: string): string {
  const parsed = parseDid(`did:web:${host.toLowerCase()}:users:${userUuid.toLowerCase()}`);
  if (!parsed) throw new Error(`failed to construct wechat did:web for ${userUuid}`);
  return `did:web:${host.toLowerCase()}:users:${userUuid.toLowerCase()}`;
}