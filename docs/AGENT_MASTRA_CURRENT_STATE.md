# Agent / Mastra 当前实现状态（2026-06-27 快照）

> 配套：[`MASTRA_TOPLEVEL_DESIGN.md`](./MASTRA_TOPLEVEL_DESIGN.md) · [`ARCHITECTURE_ASCII.md`](./ARCHITECTURE_ASCII.md)
> 对齐：`openspec/changes/agent-self-learning-platform` 已归档；下一步是 4 个新 change（`ui-vitality-refresh` / `content-ecosystem-density` / `user-engagement-loop` / `ops-admin-polish`）。

## 0. 一句话总结

**3 Agent / 14 Tool / 5 Workflow / 6 Mastra 包 / 3-layer 流水线（fetch → curate → review）已就位**；自学习在 `selector-learner.ts` + `learn-selector` tool + `score-content` prompt 反馈已闭环；缺的是 UI 可视化（`/admin/agent` 已建但能力面板稀疏）、30+ 真实数据源、4 张互动表（likes/follows/comments/feed）。

## 1. 代码量与模块清单

| 路径 | 行数 | 角色 |
|---|---:|---|
| `src/mastra/index.ts` | 140 | Mastra 单实例（agents + workflows 注册） |
| `src/mastra/agent-wrapper.ts` | 48 | `withDynamicModel()` 动态模型覆盖 |
| `src/mastra/memory.ts` | 111 | 语义记忆（pgvector） |
| `src/mastra/model-resolver-db.ts` | 115 | 模型从 `ai_models` 表读取 |
| `src/mastra/model-resolver.ts` | 53 | 静态兜底模型解析 |
| `src/mastra/mcp-server.ts` | 88 | MCP server（暴露给外部） |
| `src/mastra/mcp-clients.ts` | 51 | MCP client 调用外部工具 |
| `src/mastra/agents/opc-discovery-agent.ts` | 51 | Tier 1：抓取 |
| `src/mastra/agents/opc-curator-agent.ts` | 61 | Tier 2：评分/去重/分类 |
| `src/mastra/agents/opc-chat-agent.ts` | 47 | 聊天 UI agent |
| `src/mastra/workflows/discover-workflow.ts` | 291 | 主编排（5 步） |
| `src/mastra/workflows/enrich-workflow.ts` | 87 | 增量内容补全 |
| `src/mastra/workflows/health-check-workflow.ts` | 82 | 数据源健康度 |
| `src/mastra/workflows/weekly-radar-workflow.ts` | 66 | 周雷达汇总 |
| `src/mastra/workflows/user-onboarding-workflow.ts` | 78 | 新用户引导 |
| `src/mastra/tools/fetch-rss.ts` | 60 | RSS 抓取 |
| `src/mastra/tools/fetch-url.ts` | 60 | 单 URL 抓取 |
| `src/mastra/tools/fetch-html-scrape.ts` | 76 | HTML 选择器抓取 + 自愈 |
| `src/mastra/tools/fetch-json-api.ts` | 64 | JSON API 抓取 |
| `src/mastra/tools/fetch-csv.ts` | 55 | CSV 抓取 |
| `src/mastra/tools/fetch-flight.ts` | 72 | RSC Flight 抓取（opcquan） |
| `src/mastra/tools/score-content.ts` | 76 | LLM 评分 0-100 |
| `src/mastra/tools/dedupe-content.ts` | 106 | 向量去重 |
| `src/mastra/tools/classify-content.ts` | 70 | 分类 target_type |
| `src/mastra/tools/enrich-content.ts` | 85 | 弱字段补全 |
| `src/mastra/tools/extract-assets.ts` | 88 | 链接/图片/视频抽取 |
| `src/mastra/tools/learn-selector.ts` | 69 | 选择器自学习 |
| `src/mastra/tools/submit-review.ts` | 93 | 推入 review_queue |
| `src/mastra/tools/vector-query.ts` | 49 | pgvector 语义检索 |
| `src/lib/agent/orchestrator.ts` | 549 | 批跑编排（cron/CLI） |
| `src/lib/agent/selector-learner.ts` | 269 | 自学习核心（DB 持久化） |
| `src/lib/agent/curator-pipeline.ts` | 190 | Tier 2 完整流水线 |
| `src/lib/agent/normalize.ts` | 54 | 字段守卫 |
| `src/lib/agent/limits.ts` | 28 | 限额 |
| `src/lib/agent/mastra.ts` | 31 | server-side 桥 |
| `src/lib/agent/providers/` | — | LLM 多 provider 适配 |
| **小计** | **~3,513** | （不含 node_modules） |

## 2. 三层 Agent 流水线（已闭环）

```
┌────────────────────┐    ┌────────────────────┐    ┌────────────────────┐
│ Tier 1: discovery   │    │ Tier 2: curator    │    │ Tier 3: admin      │
│ (opc-discovery-     │───▶│ (opc-curator-agent)│───▶│ (人工 review)       │
│  agent)             │    │                    │    │                    │
│ 5 fetch tools       │    │ 5 curate tools     │    │ /admin/review      │
│ submit-review       │    │ vector dedupe      │    │ approve / reject   │
└────────────────────┘    └────────────────────┘    └────────────────────┘
        │                          │                          │
        ▼                          ▼                          ▼
   extracted_items           review_queue              7 张目标表
   (原始抓取)                (待审)                    (正式发布)
```

**已配对的 OpenSpec spec**：`agent-auto-collection-coverage` / `agent-self-learning` / `agent-sync-dashboard` / `curator-agent` / `mastra-evals` / `mastra-mcp` / `mastra-memory-rag` / `mastra-workflows` 等 12 个。

## 3. 自学习（self-learning）能力

| 能力 | 文件 | 已实现 |
|---|---|---|
| 选择器成功率统计 | `selector-learner.ts` + `learn-selector.ts` | ✅ 失败 3 次自动 disable 24h |
| Selector 旋转写回 | `orchestrator.ts` (8.1-8.3 fix) | ✅ 写入 `itemSelector` 字段 |
| LLM 评分 prompt 反馈 | `score-content.ts` | ✅ "近 5 条相似"上下文 |
| 字段守卫自愈 | `normalize.ts` | ✅ 空串→undefined |
| 评估（evals） | `src/mastra/evals/` | ⚠️ 框架就位，少量 case |
| `/admin/agent` 可视化 | 4 pane UI | ✅ 已建，c0b1a73 提交 |
| Selector 演化时间线 | `/admin/agent` | ⚠️ 数据有，UI 展示稀疏 |
| LLM 决策日志 | `agent_runs.error` | ✅ silent insert error 修复后已 surface |

**已暴露能力缺口**（admin-screenshots 验证）：
1. `/admin/agent` 学习面板（"learning"）只显示 `last_run_at`，没有 selector 演化曲线
2. `extract-assets-from-html` 对 RSS 链接文章生效（8.5 fix 已修），但需要更多"链接 / 图片 / 视频"展示位

## 4. 6 个 Mastra 包复用现状

| 包 | 版本 | 复用方式 | 健康度 |
|---|---|---|---|
| `@mastra/core` | 1.45.0 | Agent / Workflow / Tool 基类 | ✅ 主力 |
| `@mastra/memory` | 1.21.1 | 对话历史 + pgvector | ✅ `memory.ts` |
| `@mastra/rag` | 2.3.0 | 文档分块（暂未重度用） | ⚠️ 仅 `vector-query` |
| `@mastra/pg` | 1.14.1 | PG 存储后端（Supabase） | ✅ `ensureMastraStorage()` |
| `@mastra/mcp` | 1.12.0 | MCP server + client | ✅ `/api/mcp` 路由 |
| `@mastra/ai-sdk` | 1.4.5 | 桥接 Vercel AI SDK 流式 | ✅ `/api/chat` |

## 5. 数据流时序（端到端）

```
T+0s   cron / 手动触发 `pnpm agent:run`
T+0.1s orchestrator 取出 enabled sources（默认 14 个）
T+0.5s 8 个并发任务分发（concurrency=8，目标）
T+2s   fetch-* 完成（RSS 1-3s / HTML 3-5s / JSON 1s）
T+3s   normalize: 空字段 + URL 解链
T+4s   score-content: LLM 评分（deepseek-chat，约 1.5s/源）
T+5s   dedupe-content: pgvector 余弦相似 ≥ 0.92 丢弃
T+6s   classify-content: target_type + tags
T+7s   enrich-content: 弱字段补全
T+8s   extract-assets: 抽取 link / image / video
T+9s   submit-review: 批量 INSERT review_queue
T+10s  admin 在 /admin/agent 看到 1 run / 8 sources / 24 items
T+30s  admin 审完，approve → 写入 7 张目标表
```

实测平均（c0b1a73 提交后）：单源 5-7s → 0.9s（5-7x 提速）— 来自 `Parallelised /api/admin/agent/sources`。

## 6. 当前已知问题（来自 `ADMIN_ANALYSIS_2026-06-24.md`）

| # | 问题 | 文件 | 严重度 |
|---|---|---|---|
| 1 | `/api/admin/agent/run` dashboard 全量跑日志不显示 source 名 | `route.ts` | P2 |
| 2 | `/admin/sources` `failingCount` 把"从未运行"的 enabled 源算异常 | `page.tsx:46` | P2 |
| 3 | 5 个真 404（`/admin/radar_issues` 等） | 路由对齐 | P1 |
| 4 | 9 / 23 数据源失败（HTML 选择器漂移） | orchestrator | P2 |
| 5 | `/admin/agent` 学习面板稀疏 | agent page | P3 |
| 6 | LLM 评分偶发 silent error（已修但需监控） | `agent_runs.error` | P1 |

## 7. 与 4 个新 change 的对接

| change | 触及 Agent/Mastra 的部分 |
|---|---|
| `ui-vitality-refresh` | `/admin/agent` 4-pane 焕新 + 玻璃动效 |
| `content-ecosystem-density` | `orchestrator.ts` 并发度 3→8、失败源修复、LLM 评分加上下文 |
| `user-engagement-loop` | 评论系统可让用户参与 review 决策（增强 Tier 3） |
| `ops-admin-polish` | `/admin/agent` 三态、sidebar 重构、dashboard 接 `agent_runs` |

## 8. 关键 commit 链

```
c0b1a73  feat(admin): self-learning visibility + bug fixes     ←  最新
610960e  feat(mastra): end-to-end API key truth + invariant guards
8a18ad1  feat(agent): mastra self-learning platform scaffolding
67c4833  feat(curator): add vector-based semantic dedupe
1e0429f  fix(orchestrator): gracefully degrade when curator columns not migrated
43dfe7f  feat(agent): integrate curator pipeline
ed14f26  feat(admin): agent-sync-dashboard change
15b1a2a  feat(mastra-admin-key-runtime): OpenSpec change
68d8ea1  fix(orchestrator): record data_sources.last_run_at
d1bb4c7  feat(agent): RSC Flight scraper + opcquan data sources
```

## 9. 下一步建议（决策点）

1. **优先做 `ops-admin-polish`**：把已知 5 个 404 + 23 页三态 + dashboard 真实化先做掉，让 admin 可用
2. **再 `ui-vitality-refresh`**：在稳定 admin 基础上做动效 + 玻璃 + 暗色，让"整个 UI 有活力"落地
3. **再 `content-ecosystem-density`**：扩 30+ 真实源，让 agent 的产出真正"丰富"
4. **最后 `user-engagement-loop`**：4 张新表 + 主页 + 推荐是产品形态升级

或在 `content-ecosystem-density` 里重点强化 **agent 自学习的可视化**（`/admin/agent` 4-pane 充实）—— 这正好契合用户强调的"agent-self-learning-platform"。
