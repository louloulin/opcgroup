import { test } from "node:test";
import assert from "node:assert/strict";
import { truncate, sha256, MAX_RAW_TEXT_CHARS, MAX_EXCERPT_CHARS, MAX_SUMMARY_CHARS, DEDUPE_WINDOW_DAYS } from "../src/lib/agent/limits.ts";

test("truncate: empty string returns empty + not truncated", () => {
  const r = truncate("", 100);
  assert.equal(r.text, "");
  assert.equal(r.truncated, false);
});

test("truncate: shorter than n returns same + not truncated", () => {
  const r = truncate("hello", 10);
  assert.equal(r.text, "hello");
  assert.equal(r.truncated, false);
});

test("truncate: longer than n slices to n + truncated true", () => {
  const r = truncate("hello world", 5);
  assert.equal(r.text, "hello");
  assert.equal(r.truncated, true);
});

test("truncate: exactly n returns same + not truncated", () => {
  const r = truncate("12345", 5);
  assert.equal(r.text, "12345");
  assert.equal(r.truncated, false);
});

test("truncate: unicode counted by JS string length (code units)", () => {
  // 中文 "你好" = 2 code units
  const r = truncate("你好世界", 2);
  assert.equal(r.text, "你好");
  assert.equal(r.truncated, true);
});

test("sha256: deterministic 8-char hex", () => {
  const a = sha256("https://example.com/article-1");
  const b = sha256("https://example.com/article-1");
  assert.equal(a, b);
  assert.match(a, /^[0-9a-f]{8}$/);
});

test("sha256: different inputs → different hashes", () => {
  assert.notEqual(sha256("url-a"), sha256("url-b"));
});

test("sha256: FNV-1a 32-bit for 'a' is known 0xe40c292c", () => {
  // FNV-1a 32-bit offset basis 0x811c9dc5 XOR 'a' (0x61) * 0x01000193 = 0xe40c292c
  // We take unsigned right shift then toString(16) padded to 8
  assert.equal(sha256("a"), "e40c292c");
});

test("limits: const values are sensible", () => {
  assert.equal(MAX_RAW_TEXT_CHARS, 50_000);
  assert.equal(MAX_EXCERPT_CHARS, 500);
  assert.equal(MAX_SUMMARY_CHARS, 2_000);
  assert.equal(DEDUPE_WINDOW_DAYS, 7);
});
