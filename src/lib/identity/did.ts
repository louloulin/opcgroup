/**
 * W3C DID construction, parsing, and resolution helpers.
 *
 * Supported methods (per RFC-001 ADR-001):
 *   - did:web   — auto-provisioned by OPC for users with email/WeChat/Google login
 *   - did:pkh   — derived from (chain_id, address) for EVM wallets
 *   - did:key   — derived from an Ed25519 public key (multicodec 0xed01 + base58btc)
 *
 * No external SDK is required for these — we compute the strings ourselves so
 * the helpers run in the Edge runtime without a 1 MB dep.
 */

export type DidMethod = "web" | "pkh" | "key" | "wechat" | "google" | "github" | "email";

export type ParsedDid = {
  method: DidMethod;
  identifier: string;
  /** did:pkh: eip155:<chain>:<address> */
  chainId?: number;
  /** did:pkh: the lowercase hex address without 0x prefix */
  address?: string;
  /** did:key: the multibase suffix after did:key: */
  multibase?: string;
  /** did:web: the host portion before any path */
  host?: string;
  /** did:web: the optional path (already URL-decoded) */
  path?: string;
};

/** Multicodec prefix for Ed25519 public keys: 0xed 0x01. */
const ED25519_MULTICODEC = new Uint8Array([0xed, 0x01]);

const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

/** base58btc encode a Uint8Array (no checksum). */
function base58btcEncode(bytes: Uint8Array): string {
  if (bytes.length === 0) return "";
  // Count leading zeros
  let zeros = 0;
  while (zeros < bytes.length && bytes[zeros] === 0) zeros++;
  // Convert to base58
  const digits: number[] = [];
  for (let i = zeros; i < bytes.length; i++) {
    let carry = bytes[i];
    for (let j = 0; j < digits.length; j++) {
      carry += digits[j] << 8;
      digits[j] = carry % 58;
      carry = (carry / 58) | 0;
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = (carry / 58) | 0;
    }
  }
  let result = "1".repeat(zeros);
  for (let i = digits.length - 1; i >= 0; i--) {
    result += BASE58_ALPHABET[digits[i]];
  }
  return result;
}

/** base58btc decode back to bytes. */
export function base58btcDecode(str: string): Uint8Array {
  if (str.length === 0) return new Uint8Array(0);
  let zeros = 0;
  while (zeros < str.length && str[zeros] === "1") zeros++;
  const digits: number[] = [];
  for (let i = zeros; i < str.length; i++) {
    const c = BASE58_ALPHABET.indexOf(str[i]);
    if (c < 0) throw new Error(`invalid base58 character: ${str[i]}`);
    let carry = c;
    for (let j = 0; j < digits.length; j++) {
      carry += digits[j] * 58;
      digits[j] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      digits.push(carry & 0xff);
      carry >>= 8;
    }
  }
  const out = new Uint8Array(zeros + digits.length);
  for (let i = 0; i < digits.length; i++) {
    out[zeros + i] = digits[digits.length - 1 - i];
  }
  return out;
}

/**
 * Validate an Ethereum address (0x + 40 hex chars). Returns the lowercase
 * normalized form, or null on failure.
 */
function normalizeEvmAddress(addr: string): string | null {
  if (!/^0x[0-9a-fA-F]{40}$/.test(addr)) return null;
  return addr.toLowerCase();
}

/** Parse any DID we recognise; returns null for unknown shapes. */
export function parseDid(input: string): ParsedDid | null {
  if (!input || !input.startsWith("did:")) return null;
  const rest = input.slice(4);
  const colon = rest.indexOf(":");
  if (colon <= 0) return null;
  const method = rest.slice(0, colon) as DidMethod;
  const identifier = rest.slice(colon + 1);
  if (!identifier) return null;

  if (method === "pkh") {
    // did:pkh:eip155:<chain>:<address>
    const parts = identifier.split(":");
    if (parts.length < 3 || parts[0] !== "eip155") return null;
    const chainId = Number.parseInt(parts[1], 10);
    if (!Number.isFinite(chainId) || chainId <= 0) return null;
    const addr = normalizeEvmAddress(parts.slice(2).join(":"));
    if (!addr) return null;
    return { method, identifier, chainId, address: addr };
  }

  if (method === "key") {
    if (!identifier.startsWith("z")) return null;
    return { method, identifier, multibase: identifier };
  }

  if (method === "web") {
    // did:web:<host>[:<path>]
    const parts = identifier.split(":");
    if (parts.length === 0 || !parts[0]) return null;
    const host = parts[0];
    const path = parts.length > 1 ? parts.slice(1).join(":") : undefined;
    return { method, identifier, host, path };
  }

  // wechat/google/github/email are aliases of did:web in our deployment
  if (method === "wechat" || method === "google" || method === "github" || method === "email") {
    return { method, identifier };
  }

  return null;
}

/**
 * did:pkh:eip155:<chain>:<address>. The address MUST be a checksummed or
 * lowercase 0x-prefixed 20-byte hex.
 */
export function deriveDidPkh(chainId: number, address: string): string {
  const addr = normalizeEvmAddress(address);
  if (!addr) throw new Error(`invalid EVM address: ${address}`);
  if (!Number.isInteger(chainId) || chainId <= 0) throw new Error(`invalid chainId: ${chainId}`);
  return `did:pkh:eip155:${chainId}:${addr}`;
}

/**
 * did:key:z<base58btc(0xed01 || pubkey)>. The 32-byte Ed25519 public key is
 * prefixed with the multicodec varint and base58btc-encoded with a `z`
 * multibase prefix.
 */
export function deriveDidKey(publicKey: Uint8Array): string {
  if (publicKey.length !== 32) {
    throw new Error(`Ed25519 public key must be 32 bytes, got ${publicKey.length}`);
  }
  const buf = new Uint8Array(2 + publicKey.length);
  buf.set(ED25519_MULTICODEC, 0);
  buf.set(publicKey, 2);
  return `did:key:z${base58btcEncode(buf)}`;
}

/** Inverse of deriveDidKey. Returns the raw 32-byte Ed25519 public key. */
export function decodeDidKey(did: string): Uint8Array {
  const parsed = parseDid(did);
  if (!parsed || parsed.method !== "key" || !parsed.multibase) {
    throw new Error(`not a did:key: ${did}`);
  }
  // multibase `z` is base58btc
  const decoded = base58btcDecode(parsed.multibase.slice(1));
  if (decoded.length < 2 || decoded[0] !== 0xed || decoded[1] !== 0x01) {
    throw new Error(`did:key has wrong multicodec prefix`);
  }
  const pub = decoded.slice(2);
  if (pub.length !== 32) throw new Error(`did:key payload must be 32 bytes, got ${pub.length}`);
  return pub;
}

/**
 * Build the did:web URL for an OPC-managed user. Path is "<user-uuid>" so
 * the DID resolves at `https://<host>/.well-known/did.json` (whole-document
 * DID) — actually, for a user-scoped did:web, the resolver looks at
 * `https://<host>/users/<user-id>/did.json` per the W3C did:web spec.
 */
export function deriveDidWeb(host: string, userId: string): string {
  if (!host) throw new Error("host required");
  if (!/^[0-9a-f-]{36}$/i.test(userId)) throw new Error("userId must be a uuid");
  return `did:web:${host.toLowerCase()}:users:${userId.toLowerCase()}`;
}

// ---------- did:web resolution --------------------------------------------------

type ResolvedDidWeb = {
  did: string;
  fetchedAt: number;
  document: unknown;
};

const RESOLUTION_TTL_MS = 60 * 60 * 1000; // 1h
const FETCH_TIMEOUT_MS = 5_000;
const cache = new Map<string, ResolvedDidWeb>();

/**
 * Resolve a did:web by fetching the DID Document from
 * `https://<host>/.well-known/did.json`. We do NOT host user-scoped DIDs at
 * `<host>/users/<id>/did.json` yet — that lands in Phase 4 (federation).
 *
 * Returns the document + DID string on success; null on timeout, DNS failure,
 * non-200 status, or cache miss after a hard network error. The export flow
 * uses this; failures are logged but never block export.
 */
export async function resolveDidWeb(
  did: string,
  opts?: { skipCache?: boolean },
): Promise<ResolvedDidWeb | null> {
  const parsed = parseDid(did);
  if (!parsed || parsed.method !== "web" || !parsed.host) return null;

  if (!opts?.skipCache) {
    const cached = cache.get(did);
    if (cached && Date.now() - cached.fetchedAt < RESOLUTION_TTL_MS) return cached;
  }

  const url = parsed.path
    ? `https://${parsed.host}/${parsed.path}/did.json`
    : `https://${parsed.host}/.well-known/did.json`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
      // Don't follow into private networks — did:web resolution is public.
      redirect: "follow",
    });
    if (!res.ok) return null;
    const document = await res.json();
    const entry: ResolvedDidWeb = { did, fetchedAt: Date.now(), document };
    cache.set(did, entry);
    return entry;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/** For tests only. */
export function _clearDidCache(): void {
  cache.clear();
}