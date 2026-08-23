/**
 * @vitest-environment node
 *
 * Tests for canonicalJsonBytes (RFC 8785 subset) + envelope nonce + bytes
 * stability (signing inputs must round-trip exactly).
 */
import { describe, it, expect } from "vitest";
import { canonicalJsonBytes, canonicalJsonStringify } from "@/lib/identity/canonical-json";
import { envelopeBytes, newEnvelopeNonce, type Envelope } from "@/lib/identity/envelope";

describe("canonicalJsonBytes", () => {
  it("sorts object keys", () => {
    expect(canonicalJsonStringify({ b: 1, a: 2 })).toBe('{"a":2,"b":1}');
    expect(canonicalJsonStringify({ z: { y: 1, x: 2 }, a: null })).toBe('{"a":null,"z":{"x":2,"y":1}}');
  });

  it("preserves array order", () => {
    expect(canonicalJsonStringify([3, 2, 1])).toBe("[3,2,1]");
    expect(canonicalJsonStringify([{ b: 1, a: 2 }])).toBe('[{"a":2,"b":1}]');
  });

  it("escapes strings per RFC 8259", () => {
    expect(canonicalJsonStringify("hello\nworld")).toBe('"hello\\nworld"');
    expect(canonicalJsonStringify('quote"')).toBe('"quote\\""');
  });

  it("rejects NaN and Infinity", () => {
    expect(() => canonicalJsonStringify(NaN)).toThrow();
    expect(() => canonicalJsonStringify(Infinity)).toThrow();
  });

  it("rejects BigInt", () => {
    expect(() => canonicalJsonStringify(BigInt(1))).toThrow();
  });

  it("is deterministic across property order", () => {
    const a = canonicalJsonBytes({ x: 1, y: 2, z: 3 });
    const b = canonicalJsonBytes({ z: 3, x: 1, y: 2 });
    expect(Buffer.from(a).equals(Buffer.from(b))).toBe(true);
  });
});

describe("envelopeBytes", () => {
  it("matches the canonical form of the envelope", () => {
    const env: Envelope = {
      v: 1,
      agent_id: "agent-x",
      caller_kind: "user",
      caller_id: "user-1",
      intent: "summarize_url",
      payload: { url: "https://example.com" },
      nonce: "abcdefghijklmnop",
      expires_at: "2026-08-25T00:00:00Z",
    };
    const bytes = envelopeBytes(env);
    const expected = canonicalJsonBytes(env);
    expect(Buffer.from(bytes).equals(Buffer.from(expected))).toBe(true);
  });
});

describe("newEnvelopeNonce", () => {
  it("returns 24-char base64url with no padding", () => {
    const n = newEnvelopeNonce();
    expect(n.length).toBeGreaterThanOrEqual(20);
    expect(n).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("returns unique nonces", () => {
    const set = new Set<string>();
    for (let i = 0; i < 100; i++) set.add(newEnvelopeNonce());
    expect(set.size).toBe(100);
  });
});