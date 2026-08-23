/**
 * Mastra agent definition.
 * Uses @mastra/core's Agent API with custom Tools.
 * The orchestrator (separate file) actually invokes fetch + persists results.
 * Mastra here provides structured LLM-driven normalization when LLM_PROVIDER != "none".
 */
import { Agent } from "@mastra/core/agent";

export const opcDiscoveryAgent = new Agent({
  id: "opc-discovery-agent",
  name: "opc-discovery-agent",
  description: "OPC data discovery agent: fetches from sources, normalizes, and prepares items for human review.",
  instructions: `You are an OPC (One-Person Company) data discovery agent.
Given a raw item from a public source, you extract:
- title: concise, ≤200 chars
- summary: ≤300 chars
- excerpt: ≤500 chars (the hook)
- image: url or null
- author: string or null
- published_at: ISO 8601 or null

Rules:
- NEVER invent facts
- NEVER store the full page text
- If a field is missing, return null
- Return ONLY valid JSON matching the schema.`,
  model: {} as any, // model is only used when LLM_PROVIDER=openai
});
