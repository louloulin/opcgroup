/**
 * Backward-compatible entrypoint.
 * Re-exports from ./index.ts so existing imports (`./providers/llm`) keep working.
 */
export { normalizeWithLLM, chatComplete, resolveModel } from "./index";
export type { ResolvedModel, ChatMessage, ChatOptions, ChatResult } from "./types";
