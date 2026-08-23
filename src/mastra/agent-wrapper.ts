/**
 * Thin wrapper that injects a DB-backed dynamic model into a Mastra Agent.
 *
 * Mastra Agent instances have a `model` field that's evaluated when the
 * Agent class is instantiated (module load time). For most LLM providers
 * this means env vars set at process start are the only thing that works.
 *
 * To make admin-configured keys (via /admin/models) take effect without a
 * redeploy, we expose:
 *   - `withDynamicModel(agent)` — clones the agent and assigns the
 *     current default model from the DB on each call. Throws
 *     `NoRealModelConfiguredError` when the resolver returns the sentinel
 *     (no DB row + no env).
 *   - `dynamicGenerate(agent, prompt, opts)` — convenience wrapper around
 *     `agent.generate` that always uses the latest DB model.
 *
 * Usage:
 *   import { dynamicGenerate } from "../agent-wrapper";
 *   const text = await dynamicGenerate(opcDiscoveryAgent, "summarize ...");
 */
import type { Agent } from "@mastra/core/agent";
import {
  isNoRealModel,
  NoRealModelConfiguredError,
  resolveMastraModel,
} from "./model-resolver-db";

export async function withDynamicModel<T extends Agent>(agent: T): Promise<T> {
  const model = await resolveMastraModel();
  if (isNoRealModel(model)) {
    throw new NoRealModelConfiguredError();
  }
  // Mutating model on the agent is supported in @mastra/core. Casting
  // through unknown because the public TS type doesn't expose the setter.
  (agent as unknown as { model: unknown }).model = model as never;
  return agent;
}

export async function dynamicGenerate(
  agent: Agent,
  prompt: string,
  opts?: Record<string, unknown>,
): Promise<string> {
  await withDynamicModel(agent);
  const r = await agent.generate(prompt, opts as never);
  // Mastra returns { text: string, ... } on success
  return (r as unknown as { text?: string }).text ?? "";
}
