/**
 * Mastra Memory + Storage singletons.
 *
 * Pairs with `agent-self-learning-platform` OpenSpec change.
 *
 * Backed by Supabase Postgres via @mastra/pg:
 *   - PostgresStore: working memory + threads + workflow runs
 *   - PgVector:      semantic recall (1536-dim, matches text-embedding-3-small)
 *
 * Falls back gracefully when MASTRA_PG_DISABLED=1 (e.g. local dev without Supabase).
 *
 * NOTE: @mastra/pg uses dynamic imports to avoid build-time version conflicts
 * with @mastra/core. The actual PostgresStore/PgVector are loaded at runtime.
 */

const DISABLED = process.env.MASTRA_PG_DISABLED === "1";

function connectionStringOrNull(): string | null {
  if (DISABLED) return null;
  const cs = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL || "";
  return cs || null;
}

let _memory: unknown = null;
let _storage: unknown = null;

async function loadPg(): Promise<{ PostgresStore: new (...args: any[]) => any; PgVector: new (...args: any[]) => any } | null> {
  try {
    const pg = await import("@mastra/pg");
    return { PostgresStore: pg.PostgresStore, PgVector: pg.PgVector };
  } catch (e) {
    console.warn("[mastra/memory] failed to load @mastra/pg:", e instanceof Error ? e.message : e);
    return null;
  }
}

async function loadMemory(): Promise<{ Memory: new (...args: any[]) => any } | null> {
  try {
    const mem = await import("@mastra/memory");
    return { Memory: mem.Memory };
  } catch (e) {
    console.warn("[mastra/memory] failed to load @mastra/memory:", e instanceof Error ? e.message : e);
    return null;
  }
}

/**
 * Top-level Mastra storage (workflow runs, eval traces, etc.).
 * Use for `new Mastra({ storage: ... })`.
 */
export async function getMastraStorage(): Promise<any | null> {
  if (_storage) return _storage;
  const cs = connectionStringOrNull();
  if (!cs) return null;
  const pg = await loadPg();
  if (!pg) return null;
  try {
    _storage = new pg.PostgresStore({ connectionString: cs });
    return _storage;
  } catch (e) {
    console.warn("[mastra/memory] failed to initialize storage:", e instanceof Error ? e.message : e);
    return null;
  }
}

/**
 * Memory with semantic recall and working memory. Attach to Agents via
 * `new Agent({ memory: await getMastraMemory() ?? undefined })`.
 */
export async function getMastraMemory(): Promise<any | null> {
  if (_memory) return _memory;
  const cs = connectionStringOrNull();
  if (!cs) return null;
  const pg = await loadPg();
  const mem = await loadMemory();
  if (!pg || !mem) return null;
  try {
    _memory = new mem.Memory({
      storage: new pg.PostgresStore({ connectionString: cs }),
      vector: new pg.PgVector({ connectionString: cs }),
      options: {
        lastMessages: 20,
        semanticRecall: {
          topK: 5,
          messageRange: 2,
        },
        workingMemory: {
          enabled: true,
        },
      },
      embedder: process.env.MASTRA_EMBEDDER || "openai/text-embedding-3-small",
    });
    return _memory;
  } catch (e) {
    console.warn("[mastra/memory] failed to initialize, falling back to in-memory only:", e instanceof Error ? e.message : e);
    return null;
  }
}

/**
 * Lazy helper: build the same shape Memory exposes for tests without requiring Postgres.
 */
export function describeMastraMemory(): {
  enabled: boolean;
  reason: string;
} {
  if (DISABLED) return { enabled: false, reason: "MASTRA_PG_DISABLED=1" };
  if (!process.env.DATABASE_URL && !process.env.SUPABASE_DB_URL)
    return { enabled: false, reason: "DATABASE_URL missing" };
  return { enabled: true, reason: "ready" };
}
