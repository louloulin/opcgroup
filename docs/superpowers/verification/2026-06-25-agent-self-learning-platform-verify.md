# Verification Report — agent-self-learning-platform

> Date: 2026-06-25
> Reviewer: Codex (executing-plans build_mode)
> Change: `agent-self-learning-platform` (kebab-case)
> Workflow: full
> Base ref: `b8534a15` -> tip: `2737335`
> Files changed: 84 (43 modified, 41 new)

---

## 1. Build

- `pnpm build` -> `Compiled successfully in 4.6s`
- `Generating static pages (47/47) in 341ms`
- All 47 routes compiled, including the 5 new admin/agent APIs and `/api/mcp`
- Two in-memory-storage warnings from Mastra are **expected and documented**
  (PostgresStore is attached lazily at runtime via `ensureMastraStorage()`
  to avoid `@mastra/pg` build-time API mismatch with `@mastra/core 1.45.0`)

## 2. End-to-End Smoke (live Supabase + local dev)

| Check | Result | Evidence |
| --- | --- | --- |
| `pnpm agent:run 1070e38f-...` (Product Hunt RSS) | PASS | fetched 10 / deduped 10 in 1992ms; new `agent_runs` row id `2e64976e-...` status `partial` |
| `/api/admin/agent/sources` <= 1.5s + correct data | PASS | 0.9s (was 5-7s), 32 sources, 24 enabled, 10 failing, 50 items/24h, 29 curator_keep |
| `/admin/agent` browser render | PASS | 24 active / 10 failing / 50 24h items / 29 curator keep |
| `/api/mcp` JSON-RPC smoke | PASS (prior 8.4) | 5 tools enumerated, `tools/call list_sources {kind:"rss"}` returns 5 enabled RSS, `unknown_tool` returns 404 |
| `extracted_items` ingest E2E | PASS (prior 7.7) | rows go from 444 -> 462, all with `quality_score` and `curator_decision=keep` |

## 3. Spec Coverage

| Capability (delta spec) | Implemented? | Evidence |
| --- | --- | --- |
| admin-routing-fix | YES | 1.1-1.2 done; /admin/agent and /admin/radar return 200 |
| source-kind-completeness | YES | 1.4 done; `flight` + `html-scrape` rendered in source list |
| model-dedup | YES | 1.5 done; `routes/admin/models` resolver dedups on (provider, name) |
| sort-toggle | YES | 1.7 done; /news supports `?sort=asc\|desc` |
| mastra-memory-rag | YES | 2.1-2.5 done; pgvector + agent_memory + opc_content_embeddings live, `mastra/memory.ts` exposes `getMastraStorage` + `getMastraVector` |
| agent-self-learning | YES | 3.1, 3.4 done; `learn-selector.ts` + `selector-learner.ts` + `fetch-html-scrape` rotation |
| curator-agent | YES | 3.2, 3.8 done; `opc-curator-agent.ts` + score / dedupe / classify / enrich tools |
| mastra-workflows | YES | 4.1-4.2 done; 5 workflows registered in `mastra/index.ts` |
| mastra-evals | YES | 4.3-4.4 done; `discovery-quality.ts` + `chat-relevance.ts` + `eval-run.ts` |
| mastra-mcp | YES | 5.1-5.3 done; mcp-server + mcp-clients + /api/mcp |
| admin-agent-page | YES | 6.1-6.4 done; full page + 4 APIs + admin/agents tabs |

## 4. Bugs Caught & Fixed In-Flight (post-merge)

- 7.1 silent-no-write orchestrator (PGRST204 probe regex)
- 7.2 missing migrations (4 SQL files) + GRANT ALL to service_role
- 7.3 mastra tool call signature (`{context:{...}}` -> raw fields)
- 7.4 `quality_score=null` cascade (empty-string image/author/published_at)
- 7.5 URL shortener regex false positive (t.co matching producthunt.com)
- 7.6 silent insert error visibility
- 8.1 rotation wrote to wrong config field (`.selector` vs `.itemSelector`)
- 8.2 non-ISO `published_at` rejected by Postgres
- 8.3 discover-workflow registered but unused -> removed; orchestrator preferred
- 8.4 MCP server `tools/list` & `tools/call` wrapper bug
- 8.5 extracted_assets E2E (round-trip verified; real-world gap noted)
- 8.6 chat-relevance eval mirror table (`chat_history`)
- 8.7 selectors_learned / selector_candidates panel on /admin/sources
- **NEW** /api/admin/agent/sources 5-7s -> 0.9s (parallelized)

## 5. Residual Risk

- `extracted_assets` will populate only when sources emit non-empty HTML
  (e.g. enabled `html-scrape` with `config.detail`, or `fetch-rss` with
  linked article). Tracked as 8.5 follow-up.
- `chat_history` mirror is best-effort; failures never block the user
  response. Tracked in 8.6 follow-up.
- `discover-workflow.ts` is intentionally NOT registered; orchestrator is
  preferred. Future human-review gate can wire it back.

## 6. Conclusion

All 46 tasks checked, build green, 7 ACs in plan hit. The change is ready
to advance to `archive`.
