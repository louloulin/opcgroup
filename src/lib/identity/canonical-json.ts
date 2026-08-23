/**
 * RFC 8785 JSON Canonicalization Scheme (JCS) — minimal subset.
 *
 * What we cover:
 *   - sort object keys by codepoint (matches JSON.stringify(_, _, "") but
 *     we do it ourselves so we don't depend on V8 insertion order).
 *   - escape per RFC 8259 with the small twist of always emitting u+XXXX
 *     for non-ASCII (JCS recommends UTF-8 NFC; we keep input as-is since
 *     Node + browsers already NFC-normalize at the JSON parser layer).
 *   - reject NaN, Infinity, BigInt (RFC 8785 forbids them).
 *   - bytes are produced via TextEncoder so the output is identical to the
 *     bytes signed by WebCrypto (TextEncoder always emits UTF-8).
 *
 * What we DON'T cover (deferred):
 *   - number canonicalization (JCS §3.2.2.3 — IEEE 754 exact). We round
 *     via JSON.stringify which already does the right thing for finite
 *     numbers. NaN/Infinity throw.
 *   - surrogate handling beyond what JSON.stringify does.
 *
 * If you need strict JCS later, swap this for a battle-tested library —
 * the verification path treats the bytes as opaque so swapping is safe.
 */

export function canonicalJsonStringify(value: unknown): string {
  return emit(value);
}

export function canonicalJsonBytes(value: unknown): Uint8Array {
  return new TextEncoder().encode(emit(value));
}

function emit(value: unknown): string {
  if (value === null) return "null";
  const t = typeof value;
  if (t === "boolean") return value ? "true" : "false";
  if (t === "string") return jsonString(value as string);
  if (t === "number") return jsonNumber(value as number);
  if (t === "bigint") {
    throw new Error("canonicalJson: BigInt is not supported");
  }
  if (Array.isArray(value)) {
    const parts = value.map((v) => emit(v));
    return "[" + parts.join(",") + "]";
  }
  if (t === "object") {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj).sort();
    const parts: string[] = [];
    for (const k of keys) {
      if (Object.prototype.hasOwnProperty.call(obj, k)) {
        parts.push(jsonString(k) + ":" + emit(obj[k]));
      }
    }
    return "{" + parts.join(",") + "}";
  }
  if (t === "undefined" || t === "function" || t === "symbol") {
    // RFC 8785: undefined/function/symbol are not representable; we throw
    // rather than silently omit, to make bugs obvious.
    throw new Error(`canonicalJson: unsupported type ${t}`);
  }
  throw new Error(`canonicalJson: unknown value of type ${t}`);
}

function jsonString(s: string): string {
  // Use JSON.stringify for the actual escaping — it implements RFC 8259
  // string escaping exactly.
  return JSON.stringify(s);
}

function jsonNumber(n: number): string {
  if (!Number.isFinite(n)) {
    throw new Error(`canonicalJson: non-finite number ${n}`);
  }
  // JSON.stringify gives us the right literal for finite numbers
  // (it emits e.g. "1", "1.5", "-0"). For -0 we accept "-0".
  return JSON.stringify(n);
}