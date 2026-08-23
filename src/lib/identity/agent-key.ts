/**
 * Ed25519 keypair lifecycle for AI agents.
 *
 * Agents are issued a did:key whose private signing key MUST never leave the
 * database in plaintext. We generate the keypair via WebCrypto (Node 18+
 * exposes Ed25519), then ship the bytes to the DB through the
 * `opc_register_agent_identity` RPC which encrypts with pgcrypto.
 */
import { decodeDidKey, deriveDidKey } from "@/lib/identity/did";

const ALG = "Ed25519" as AlgorithmIdentifier;

/** Generate a fresh Ed25519 keypair for an agent. */
export async function generateAgentKeypair(): Promise<{
  did: string;
  publicKeyBase64: string;
  privateKeyBytes: Uint8Array;
}> {
  if (typeof crypto === "undefined" || !crypto.subtle) {
    throw new Error("WebCrypto unavailable; Ed25519 generation requires a secure runtime");
  }
  // The string form of AlgorithmIdentifier is correct for Ed25519 in WebCrypto,
  // but the @types/node definition lags behind — cast to keep tsc quiet.
  const subtle = crypto.subtle as unknown as {
    generateKey: (
      alg: AlgorithmIdentifier | { name: string },
      extractable: boolean,
      keyUsages: KeyUsage[],
    ) => Promise<CryptoKeyPair>;
    exportKey: (format: KeyFormat, key: CryptoKey) => Promise<ArrayBuffer>;
    importKey: (
      format: KeyFormat,
      keyData: BufferSource,
      alg: AlgorithmIdentifier | { name: string },
      extractable: boolean,
      keyUsages: KeyUsage[],
    ) => Promise<CryptoKey>;
    sign: (alg: AlgorithmIdentifier | { name: string }, key: CryptoKey, data: BufferSource) => Promise<ArrayBuffer>;
    verify: (alg: AlgorithmIdentifier | { name: string }, key: CryptoKey, signature: BufferSource, data: BufferSource) => Promise<boolean>;
  };
  const alg = { name: "Ed25519" } as const;
  const pair = await subtle.generateKey(alg, true, ["sign", "verify"]);
  const rawPub = new Uint8Array(await subtle.exportKey("raw", pair.publicKey));
  const rawPriv = new Uint8Array(await subtle.exportKey("pkcs8", pair.privateKey));
  // PKCS8 Ed25519 private keys carry a 16-byte wrapper:
  //   30 2e 02 01 00 30 05 06 03 2b 65 70 04 22 04 20 <32-byte seed>
  // We strip the wrapper so we store only the 32-byte seed, which is what
  // `crypto.subtle.importKey("raw", seed, ...)` expects when we re-import.
  const seed = rawPriv.slice(rawPriv.length - 32);
  return {
    did: deriveDidKey(rawPub),
    publicKeyBase64: bytesToBase64(rawPub),
    privateKeyBytes: seed,
  };
}

/** Re-import the encrypted private key bytes for signing. */
export async function importAgentPrivateKey(seedBytes: Uint8Array): Promise<CryptoKey> {
  if (seedBytes.length !== 32) {
    throw new Error(`Ed25519 seed must be 32 bytes, got ${seedBytes.length}`);
  }
  const subtle = crypto.subtle as unknown as {
    importKey: (
      format: KeyFormat,
      keyData: BufferSource,
      alg: { name: string },
      extractable: boolean,
      keyUsages: KeyUsage[],
    ) => Promise<CryptoKey>;
  };
  return subtle.importKey("raw", seedBytes as unknown as BufferSource, { name: "Ed25519" }, false, ["sign"]);
}

/** Sign a payload with the imported agent key. Returns compact 64-byte sig. */
export async function signAgentPayload(key: CryptoKey, payload: Uint8Array): Promise<Uint8Array> {
  const subtle = crypto.subtle as unknown as {
    sign: (alg: { name: string }, key: CryptoKey, data: BufferSource) => Promise<ArrayBuffer>;
  };
  const sig = await subtle.sign({ name: "Ed25519" }, key, payload as unknown as BufferSource);
  return new Uint8Array(sig);
}

/** Verify an Ed25519 signature against the agent's public key (did:key). */
export async function verifyAgentSignature(args: {
  did: string;
  payload: Uint8Array;
  signature: Uint8Array;
}): Promise<boolean> {
  const pub = decodeDidKey(args.did);
  const subtle = crypto.subtle as unknown as {
    importKey: (
      format: KeyFormat,
      keyData: BufferSource,
      alg: { name: string },
      extractable: boolean,
      keyUsages: KeyUsage[],
    ) => Promise<CryptoKey>;
    verify: (alg: { name: string }, key: CryptoKey, signature: BufferSource, data: BufferSource) => Promise<boolean>;
  };
  const key = await subtle.importKey("raw", pub as unknown as BufferSource, { name: "Ed25519" }, false, ["verify"]);
  return subtle.verify(
    { name: "Ed25519" },
    key,
    args.signature as unknown as BufferSource,
    args.payload as unknown as BufferSource,
  );
}

// ALG constant kept for backwards compatibility with existing imports.
export { ALG };

function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return Buffer.from(bin, "binary").toString("base64");
}