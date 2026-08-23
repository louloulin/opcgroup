/**
 * Signed call envelope for agent invocations.
 *
 * An envelope is the canonical request shape for calling any agent over
 * HTTP. The bytes that get signed are produced by `canonicalJsonBytes`
 * over the envelope payload (excluding the signature itself).
 *
 * Layout:
 *   {
 *     v:           1,                  // envelope version
 *     agent_id:    "slug",
 *     caller_kind: "user" | "agent" | "system",
 *     caller_id:   "uuid",
 *     intent:      "summarize_url",
 *     payload:     { ... },
 *     nonce:       "16+ char random",
 *     expires_at:  "2026-08-25T12:34:56Z"
 *   }
 *
 * The signer signs canonicalJsonBytes(envelope); the verifier rebuilds the
 * same bytes from the (sorted) JSON and checks Ed25519.
 */
import { canonicalJsonBytes } from "./canonical-json";

export type CallerKind = "user" | "agent" | "system";

export type Envelope = {
  v: 1;
  agent_id: string;
  caller_kind: CallerKind;
  caller_id: string;
  intent: string;
  payload: Record<string, unknown>;
  nonce: string;
  expires_at: string; // ISO-8601
};

/** Build the canonical bytes that will be (or were) signed. */
export function envelopeBytes(env: Envelope): Uint8Array {
  return canonicalJsonBytes(env);
}

/** Convenience: generate a 24-char base64url nonce. */
export function newEnvelopeNonce(): string {
  const bytes = new Uint8Array(18);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return base64url(bytes);
}

function base64url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  const b64 = typeof Buffer !== "undefined"
    ? Buffer.from(bin, "binary").toString("base64")
    : btoa(bin);
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}