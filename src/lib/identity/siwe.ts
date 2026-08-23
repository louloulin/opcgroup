/**
 * EIP-4361 (Sign-In with Ethereum) helpers.
 *
 * The route handler at `/api/v1/identity/dids/wallet/route.ts` lazy-imports
 * `viem` to keep the global bundle small. Nonce storage lives in
 * `user_identities.metadata.nonce` until the matching signature lands.
 */
import { deriveDidPkh } from "@/lib/identity/did";

export type SiweMessageFields = {
  domain: string;
  address: string;
  statement?: string;
  uri: string;
  version?: string;
  chainId: number;
  nonce: string;
  issuedAt?: string;
  expirationTime?: string;
};

const SIWE_VERSION = "1";

/**
 * Build a canonical EIP-4361 message. The format is dictated by the spec
 * (https://eips.ethereum.org/EIPS/eip-4361) and any whitespace tweak will
 * cause verifyMessage to fail.
 */
export function buildSiweMessage(fields: SiweMessageFields): string {
  const lines: string[] = [];
  lines.push(`${fields.domain} wants you to sign in with your Ethereum account:`);
  lines.push(fields.address);
  lines.push("");
  lines.push(fields.statement ?? "Sign in to OPC Group. This signature does not trigger a transaction.");
  lines.push("");
  lines.push(`URI: ${fields.uri}`);
  lines.push(`Version: ${fields.version ?? SIWE_VERSION}`);
  lines.push(`Chain ID: ${fields.chainId}`);
  lines.push(`Nonce: ${fields.nonce}`);
  if (fields.issuedAt) lines.push(`Issued At: ${fields.issuedAt}`);
  if (fields.expirationTime) lines.push(`Expiration Time: ${fields.expirationTime}`);
  return lines.join("\n");
}

/**
 * Cryptographic-strength random nonce, 17 chars from the alphabet used by
 * EIP-4361 (no ambiguous chars).
 */
export function newSiweNonce(): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  const bytes = new Uint8Array(17);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < bytes.length; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

export type SiweVerification = {
  ok: true;
  did: string;
  chainId: number;
  address: string;
} | {
  ok: false;
  reason: "expired" | "invalid_signature" | "address_mismatch" | "nonce_mismatch" | "domain_mismatch";
};

/**
 * Verify a SIWE signature using viem. Lazy-imported so the global bundle
 * stays lean. Callers MUST validate the nonce against their own store before
 * calling — this function does NOT consult any DB.
 *
 * `expectedNonce` should be the nonce returned by `/api/v1/auth/siwe/nonce`
 * for the current user. `expectedDomain` is typically the Host header.
 */
export async function verifySiweSignature(args: {
  message: string;
  signature: `0x${string}`;
  expectedNonce: string;
  expectedDomain: string;
  expectedAddress: string;
  chainId: number;
  now?: Date;
}): Promise<SiweVerification> {
  const { verifyMessage, recoverMessageAddress, isAddress } = await import("viem");
  const now = args.now ?? new Date();
  const lines = args.message.split("\n");
  const parsedNonce = lineAt(lines, "Nonce:");
  if (parsedNonce !== args.expectedNonce) {
    return { ok: false, reason: "nonce_mismatch" };
  }
  const parsedDomain = firstLineOf(lines);
  if (parsedDomain && parsedDomain.split(" wants you to sign in")[0] !== args.expectedDomain) {
    return { ok: false, reason: "domain_mismatch" };
  }
  if (lines.some((l) => l.startsWith("Expiration Time:") && new Date(lineAt(lines, "Expiration Time:")) < now)) {
    return { ok: false, reason: "expired" };
  }
  if (!isAddress(args.expectedAddress, { strict: false })) {
    return { ok: false, reason: "address_mismatch" };
  }

  let recovered: `0x${string}` | null = null;
  try {
    recovered = await recoverMessageAddress({ message: args.message, signature: args.signature });
  } catch {
    return { ok: false, reason: "invalid_signature" };
  }
  if (!recovered || recovered.toLowerCase() !== args.expectedAddress.toLowerCase()) {
    return { ok: false, reason: "address_mismatch" };
  }

  // Belt-and-suspenders: also call verifyMessage so we exercise viem's own
  // format checks. We don't use the boolean but the call throws on malformed
  // signatures, which we treat as invalid_signature.
  try {
    await verifyMessage({ address: recovered, message: args.message, signature: args.signature });
  } catch {
    return { ok: false, reason: "invalid_signature" };
  }

  return {
    ok: true,
    chainId: args.chainId,
    address: recovered.toLowerCase(),
    did: deriveDidPkh(args.chainId, recovered),
  };
}

function lineAt(lines: string[], prefix: string): string {
  for (const line of lines) {
    if (line.startsWith(prefix)) return line.slice(prefix.length).trim();
  }
  return "";
}

function firstLineOf(lines: string[]): string {
  return lines[0] ?? "";
}