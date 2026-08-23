/**
 * Mastra instance — single source of truth for all agents, tools, storage.
 *
 * Following the official Mastra + Next.js guide (https://mastra.ai/guides/getting-started/next-js).
 *
 * Architecture (双通道):
 *
 *   ┌────────────────────────────────────────────────────────────────┐
 *   │                    src/mastra/                                 │
 *   │                                                                │
 *   │  index.ts  ─────────►  Mastra { agents }                       │
 *   │     ▲                                                           │
 *   │     │ register                                                   │
 *   │     │                                                           │
 *   │  agents/                  tools/                               │
 *   │    ├─ opc-discovery-agent    ├─ fetch_rss                       │
 *   │    │  (批量 + 交互)            ├─ fetch_url                       │
 *   │    └─ opc-chat-agent          └─ submit_for_review               │
 *   │       (聊天 UI)                                                 │
 *   └────────────────────────────────────────────────────────────────┘
 *                  ▲                                  ▲
 *                  │ batch (cron / CLI)               │ interactive (chat UI)
 *                  │                                  │
 *        orchestrator.ts                       /api/chat → useChat
 *        (scripts/agent-run.ts)                (src/app/chat/page.tsx)
 *                  │                                  │
 *                  └──────────►  Supabase  ◄───────────┘
 *                              (extracted_items + review_queue)
 *                                       │
 *                                       ▼
 *                              Admin 人工审核 → publish
 *
 * Dynamic model: every `getAgent()` call re-reads the active default model
 * from `ai_models` (DB) so admin-side changes in /admin/models take effect
 * for both chat UI and batch sync without redeploying. See agent-wrapper.ts.
 *
 * Storage: initialized lazily via ensureMastraStorage() to avoid build-time
 * import of @mastra/pg and @mastra/memory, which can cause internal API
 * mismatches (e.g. __setLogger) across version boundaries.
 */
import { Mastra } from "@mastra/core";
import { opcDiscoveryAgent } from "./agents/opc-discovery-agent";
import { opcChatAgent } from "./agents/opc-chat-agent";
import { opcCuratorAgent } from "./agents/opc-curator-agent";
import { enrichWorkflow } from "./workflows/enrich-workflow";
import { healthCheckWorkflow } from "./workflows/health-check-workflow";
import { weeklyRadarWorkflow } from "./workflows/weekly-radar-workflow";
import { userOnboardingWorkflow } from "./workflows/user-onboarding-workflow";
import { withDynamicModel } from "./agent-wrapper";

// Build Mastra without storage — storage is attached lazily at runtime
// via ensureMastraStorage() to avoid @mastra/pg build-time import issues.
export const mastra = new Mastra({
  agents: {
    opcDiscoveryAgent,
    opcChatAgent,
    opcCuratorAgent,
  },
  workflows: {
    // discoverWorkflow is intentionally NOT registered here. The orchestrator
    // (`src/lib/agent/orchestrator.ts`) implements the same flow inline and
    // additionally covers the post-7.x self-learning rotation, multi-modal
    // assets, and curator pipeline. The workflow file remains in the tree as
    // a reference design that exercises Mastra's `suspend/resume` pattern for
    // the future "human-review approval gate" feature.
    enrichWorkflow,
    healthCheckWorkflow,
    weeklyRadarWorkflow,
    userOnboardingWorkflow,
  },
});

const AGENT_IDS = ["opc-discovery-agent", "opc-chat-agent", "opc-curator-agent"] as const;
export type AgentId = (typeof AGENT_IDS)[number];

/**
 * Override getAgentById so every retrieval of an agent first refreshes its
 * model from the DB (and env fallback). This is the entry point used by
 * /api/chat → handleChatStream, /api/admin/agent/run, and any future
 * orchestrator surface.
 */
const originalGet = mastra.getAgentById.bind(mastra);
mastra.getAgentById = (async (id: string) => {
  const agent = await originalGet(id as AgentId);
  if (!agent) return agent;
  if ((AGENT_IDS as readonly string[]).includes(id)) {
    await withDynamicModel(agent);
  }
  return agent;
}) as typeof mastra.getAgentById;

/**
 * Convenience: get an agent by id with the DB-backed model injected.
 * Use this everywhere outside of Mastra internals (routes, scripts, tools).
 */
export async function getAgent(id: AgentId) {
  const a = await mastra.getAgentById(id);
  if (!a) throw new Error(`agent not registered: ${id}`);
  return a;
}

/**
 * Synchronous version for callers that cannot await the DB lookup.
 *
 * IMPORTANT: This function does NOT consult the DB. It returns the agent with
 * the env-var fallback model that was set at module init time. It exists only
 * for callers in non-async contexts where awaiting `resolveMastraModel()` is
 * impossible.
 *
 * For production chat and cron paths, prefer `getAgent()` which does a fresh
 * DB lookup via `withDynamicModel` — that is what `/api/chat` and
 * `/api/admin/agent/run` use. Admin changes in `/admin/models` will only
 * take effect on this `getAgentSync` path after a Vercel redeploy.
 */
export function getAgentSync(id: AgentId) {
  const a = originalGet(id);
  if (!a) throw new Error(`agent not registered: ${id}`);
  return a;
}

/**
 * Lazy storage initialization. Call this at runtime (not build time) to
 * attach Postgres-backed storage to the Mastra instance. This avoids the
 * @mastra/pg + @mastra/memory build-time import that triggers __setLogger
 * errors due to internal API version mismatches.
 */
let _storageReady = false;
export async function ensureMastraStorage(): Promise<void> {
  if (_storageReady) return;
  try {
    const { getMastraStorage } = await import("./memory");
    const storage = await getMastraStorage();
    if (storage) {
      (mastra as unknown as Record<string, unknown>).storage = storage;
    }
    _storageReady = true;
  } catch (e) {
    console.warn("[mastra] storage init failed, continuing without:", e instanceof Error ? e.message : e);
  }
}
