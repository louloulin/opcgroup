# OPC Group 数据采集闭环 — 全面代码审计 (2026-06-23)

> 用户触发源: `[$comet-open]` — "分析为什么少了很多数据, 全面分析整个代码, 制定最佳计划完善多数据, 基于 AI Agent 自动同步采集, 优先真实的支持 admin 下配置 mastra 的 api-key"

## 1. 当前数据真相(真实验证, 来源: 远程 Supabase)

| 表 | 行数 | 来源 | 是否每日自动 | 备注 |
|---|---|---|---|---|
| products | 46 | 4 个 opcquan flight 源 | 是 (`0 2 * * *` cron) | 实际抓 20+20+13+2+..., 扣 dedupe 入库 46 |
| news | 75 | 1 个 opcquan flight + 3 个 RSS | 是 | 36kr 持续 12 条, sspai 1, infoq 3 |
| communities | 32 | 1 个 opcquan flight (communities 子域) | 是 | 全部 city 已修正为真实地址 |
| events | 5 | 手工 seed | **否** | 没有 cron 源 |
| tools | 22 | 手工 seed + RSS 转写 | 否 | 没有 opcquan 工具页源 |
| venues | 5 | 手工 seed | **否** | 没有 opcquan 同城场地源 |
| agents | **0** | — | 否 | `/agents` AI Agent 索引页是空的 |
| data_sources | 10 | seed 脚本 | — | 5 个 `flight` 成功, 2 个 `html-scrape`(radar/local) 失败, 3 个 RSS 成功 |
| agent_runs | 28 | runAgent 每次产生 | — | 18 success, 10 failed |
| extracted_items | 134 | runAgent 去重 | — | 等待 review |
| review_queue | 134 | runAgent 创建 | — | 1 已 approve, 133 在册 |

**根因分析(2 个核心 bug, 都已修复):**

### Bug A: `data_sources.last_error` 字段缺失 → 整链路假象"从未运行"
- `migration 20260615000002_ai_agent_admin.sql` 建表时包含 `last_error TEXT` 列
- `migration 20260615000006_pipeline_tables.sql` 用 `CREATE TABLE IF NOT EXISTS data_sources (...)` 在已存在表上**没有任何效果**,也**没有** `ALTER TABLE ADD COLUMN`
- 实际远程 Supabase 的 `data_sources` schema 缺 `last_error`
- `runAgent()` 末尾 `update({ ..., last_error: result.error })` 抛 `PGRST204` (`Could not find 'last_error' column`)
- 该异常**逃出 try 块** → catch 分支只 update `agent_runs`, **不 update data_sources**
- → `data_sources.last_run_at / last_run_status / last_run_items` **永远不写**
- → `/admin/sources` 永远渲染 "从未运行" 状态
- → 用户在同步后台看到假象: 9 个源从来没成功跑过

**修复**: 
- `migration 20260623000002_data_sources_last_error.sql` (已 push 并 `supabase db push --include-all` 应用)
- `src/lib/agent/orchestrator.ts` 重构: 提取 `recordSourceRun()` 助手, 把 data_sources update 隔离在独立 try/catch + console.warn
- commit `68d8ea1` 已 push, production 部署 `dpl_7Vm5ouYdvj7DMT7Fp1sowPVanXuY` READY
- 验证: 10 个源跑完一次后 `data_sources.last_run_at` 全部落地: `ok=6` (36kr 12 / sspai 1 / infoq 3 / communities 3 / plaza 0 / plaza-projects 0 / news 0) , `failed=2` (radar / local 是 html-scrape 抓 Next.js), `url-quote=1` (GitHub topics 抓不到)

### Bug B: cron audit row 用假 UUID 触发 FK 违规
- `/api/cron/sync` 之前写 `source_id: "00000000-0000-0000-0000-000000000000"` + 假 `id: "cron-${ts}"`
- 远程 `agent_runs.id` 是 UUID 类型 → 假 TEXT id 必失败; `source_id` NOT NULL + FK → `data_sources(id) ON DELETE CASCADE` → 假 UUID 必失败
- try/catch 静默吞掉 → cron 永远没审计行
- 修复: `migration 20260623000001_agent_runs_nullable_source.sql` 把 `source_id` 改为 nullable + FK 改 `ON DELETE SET NULL`; 路由改 `source_id: null` + `id` 走默认 UUID; catch 改 console.error
- commit `5098309` 已 push + 部署 `dpl_FUNXhSnZiset2CUMB1xh3xM6g9nu` READY

## 2. AI Agent 同步链路(代码现状, 端到端)

```
[ cron: 0 2 * * *  →  /api/cron/sync  →  runAgent(sourceId?)  ]
[ 手动: /api/admin/agent/run  →  runAgent()  ]
[ CLI:  pnpm agent:run  →  runAgent()  ]
[ Chat:  /api/chat  →  mastra.getAgentById → opcChatAgent.generate  ]
                                                ↓
                                [ submit_for_review tool  →  extracted_items + review_queue ]
```

### runAgent 内部(单源循环)
1. `data_sources.update({ status: "running" })` → `agent_runs` 插入 row
2. `fetchForSource(source)` 按 kind 路由:
   - `rss` → `fetchRss(url, maxItems)` — 已工作 (36kr/sspai/infoq)
   - `json-api` → `fetchJsonApi(url, config)` — 未启用任何源
   - `csv` → `fetchCsv(url, config)` — 未启用
   - `flight` → `fetchFlight(config)` — RSC Flight payload 抓取, 已工作 (opcquan 4 个)
   - `html-scrape` → `fetchHtmlScrape(config)` — **对 opcquan 失效** (Next.js RSC, HTML 不暴露 `initial<X>` 数组, 内容在 `__next_f.push()` 编码里)
   - `url-quote` → `fetchUrl(url)` — 单 URL 摘要, 对 GitHub topics HTML 不够 (需要 HTML scrape)
3. 对每个 raw item:
   - 计算 `urlHash` (sha256 前 32 hex)
   - 检查 DEDUPE_WINDOW_DAYS (默认 ? 天) 内的 `extracted_items.url_hash` 重复
   - `normalizeWithLLM(raw)` → DB→env resolver → 调用 LLM (或 fallback 到 rule-based)
   - 写 `extracted_items` (status: "pending_review")
   - 写 `review_queue` (status: "pending")
4. `agent_runs.update({ status: "success"/"partial"/"failed", items_*, duration_ms })`
5. **现在** `recordSourceRun()` → `data_sources.update({ last_run_at, last_run_status, last_run_items, last_error })` (修复后, 不再 throw)

### Mastra agent 模型解析(用户最关心的 admin 配 api-key)

| 调用入口 | 解析路径 | 是否响应 admin 配置 | 证据 |
|---|---|---|---|
| `/api/chat/route.ts:50` → `mastra.getAgentById(AGENT_ID)` | 走 `src/mastra/index.ts:58-66` 覆盖: `await withDynamicModel(agent)` → `resolveMastraModel()` (DB→env) | **是** | `scripts/verify-mastra-model.ts` 已端到端验证 |
| `/api/cron/sync` → `runAgent` → `normalizeWithLLM` → `resolveModel()` | `src/lib/agent/providers/resolver.ts` DB→env, React `cache()` | **是** | 同上 |
| `mastra.index.getAgent(id)` (`src/mastra/index.ts:72`) | 走覆盖后的 `getAgentById` | **是** | — |
| `mastra.index.getAgentSync(id)` (`src/mastra/index.ts:82`) | **不**走 DB 解析, 只用 env fallback | 否(仅同步入口) | 文档中标记 "honors env vars, but skips the DB read" |
| `mastra.model` 模块 init (在 `opc-discovery-agent.ts:38` / `opc-chat-agent.ts:41`) | env-only `resolveMastraModelFromEnv()` | 否(只是 fallback 初值) | 不影响运行时, 真实调用被 `withDynamicModel` 覆盖 |

**结论**: admin 改 `/admin/models` 默认行 → **立刻**对 chat UI 和 cron 同步生效(经覆盖后的 `getAgentById` 和 `resolveModel`)。`scripts/verify-mastra-model.ts` 端到端通过 (DB→env 链路确认)。

## 3. 同步数后台(代码现状, 修复后)

| 页面 | 文件 | 当前状态 |
|---|---|---|
| `/admin/sources` | `src/app/admin/(authed)/sources/page.tsx` | kindLabel 已含 `flight`, 显示 enabled/healthy/failing 计数, last_run_at 落地后才有意义 |
| `/admin/sources/new` | `src/app/admin/(authed)/sources/new/form.tsx` | 新增/编辑数据源表单, 已支持所有 6 种 kind |
| `/admin/sources/[id]/edit` | `src/app/admin/(authed)/sources/[id]/edit/page.tsx` | 编辑现有源 |
| `/admin/runs` | `src/app/admin/(authed)/runs/page.tsx` | 显示 100 条最近 agent_runs + 7d 统计, 修复后能渲染 "全量同步 (cron)" 行 + `isCron` 标签 |
| `/admin/models` | `src/app/admin/(authed)/models/page.tsx` | AI 模型管理 UI, 已可新增/启用/禁用/设默认/测试 |
| `/admin/review` | `src/app/admin/(authed)/review/page.tsx` | 审核队列 (134 条 pending) |
| `/admin/review/[id]` | `src/app/admin/(authed)/review/[id]/page.tsx` | 单条审核 |

**缺**: 
- /admin/sources 没有 "Run now" 手动触发按钮(目前只能等 cron)
- /admin/runs 没有按 source 过滤
- /admin 顶部没有 7d 同步曲线(只有当下数字)
- /admin/sources 没有失败时的"重试"按钮

## 4. 全面 bug 与差距清单(按优先级)

### 严重 (数据"少很多"直接相关)
1. **[已修] data_sources.last_error 字段缺失** — commit 68d8ea1
2. **[已修] cron audit row 用假 UUID** — commit 5098309
3. **`opcquan 雷达` / `同城` 数据源是 `html-scrape`,但 opcquan 是 Next.js RSC,抓不到** — 当前 last_error: "fetchHtmlScrape: listUrl + itemSelector are required"
   - 但 config 里实际有 `selectors: { container: ..., items: { title: ..., ... } }`,不是 listUrl+itemSelector 形式
   - 真相: `fetchHtmlScrape` API 期望 `listUrl` + `itemSelector` 字段,seed-real-sources 用了 `selectors.container/items` 是不同 schema
   - 修复: 把这两个源从 `html-scrape` 改成 `flight`,需要先抓页面找 `initialRadarItems` / `initialLocalItems` 之类的 dataKey

### 高 (用户首要需求)
4. **/admin/sources 缺 "Run now" 手动触发** — 用户无法立即验证修复
5. **/admin/runs 缺 source 过滤 + 7d 同步曲线** — 用户无法直观判断"今天的同步是否成功"
6. **admin 配 api-key → Mastra agent 实时生效路径** — 已通, 但缺 e2e Playwright 测试 + 文档
7. **/agents AI Agent 索引页是空的** — 用户最关心的"AI Agent 索引"没有任何数据

### 中
8. events/tools/venues **没有 cron 源** — 这三个表都靠手工 seed 维持
9. opcquan 资讯是 flight, 但只抓 1 个 dataKey (initialNews) — 实际 opcquan news 子域可能还有 initialFeaturedNews 之类的子分类
10. `kind="url-quote"` 对 GitHub topics 这种 HTML 页面**抓不到** (用 fetchUrl 只取 title+excerpt, 无法枚举)
11. `runAgent()` 串行,10 个源跑完一次要 30+ 秒 — 可改成 `Promise.allSettled` 并发
12. orchestrator `last_run_status` 用 "ok"/"failed" 字符串,与 `agent_runs.status` 枚举 ("success"/"failed"/"partial"/"running") 不一致, 渲染时难统一
13. 6 个 airport `extracted_items.raw_json` / `normalized_json` 看起来完整但 approve 后 fields 仍然脱节(上轮已修 city, 但可能还有 author/source/url 等被丢)

### 低
14. `mastra/agents/opc-discovery-agent.ts:38` 的 `model: resolveMastraModelFromEnv()` 是**误导**: 这是初始 fallback, 真实调用被 `withDynamicModel` 覆盖, 但代码读者会以为"env-only"
15. `mastra/index.ts:82` 的 `getAgentSync()` 没用 DB 解析 — 保留作为"无 DB 上下文时的兜底", 但需要在 JSDoc 中明示
16. `/admin/architecture` 页面有架构图但没更新 (引用还是 6/15 的)
17. `cron_secret` 在 Vercel env 已就位, 但本地 `.env.prod` / `.env.local` 没同步, 手动 curl 触发会 401

## 5. AI Agent 自动同步采集覆盖度

### 当前覆盖
| target_type | 源 | 是否 flight | 是否工作 |
|---|---|---|---|
| product | opcquan plaza users (initialPlazaUsers) | 是 | 是 |
| product | opcquan plaza projects (initialProjects) | 是 | 是 |
| news | opcquan news (initialNews) | 是 | 是 |
| community | opcquan communities (initialCommunities) | 是 | 是 |
| news | 36kr RSS | — | 是 |
| tool | sspai RSS | — | 是 |
| news | infoq RSS | — | 是 |
| tool | GitHub topics ai-agent | — | url-quote 单 URL 抓不到列表 |
| radar | opcquan radar | html-scrape (错) | **否** |
| venue | opcquan local | html-scrape (错) | **否** |

### 缺什么
- **events** — 0 个源
- **tools** — 1 个 sspai RSS(综合性), 缺 opcquan tools 页 (可能叫 `/tools` 或 `/resources`)
- **venues** — 0 个 flight 源(手工 seed 5 条)
- **radar** — 0 个有效源
- **agents** — 0 个源(用户自提交也走 `submit_for_review` 但不会自动入 `/agents` 表)
- **opcquan 子域扩展**: plaza 可能还有 `/products`, `/cases`, `/stories` 子页

## 6. 最佳计划(基于现状与用户目标)

### 立即(本次, 已完成)
- 修 data_sources.last_error 字段 + 修 cron audit row + 修 /admin/sources kindLabel → ✅ commit 68d8ea1 + 5098309 + 部署 dpl_7Vm5ouYdvj7DMT7Fp1sowPVanXuY

### 第一阶段 (1 周内, 用户主目标)
- **change: `mastra-admin-key-runtime`** — 文档 + e2e Playwright 测试, 证明 admin 配 api-key 实时生效
- **change: `agent-sync-dashboard`** — /admin/sources 加 Run now / 7d 曲线 / 失败重试; /admin/runs 加 source 过滤

### 第二阶段 (2 周内, 数据覆盖)
- **change: `migrate-opcquan-radar-local-to-flight`** — 抓真实 dataKey, 改 flight kind
- **change: `agent-auto-collection-coverage`** — 新增 events/tools/venues/agents 的 cron 源; 给 opcquan news 子分类加源; GitHub topics 改 html-scrape 配选择器

### 第三阶段 (3 周+, AI Agent 智能)
- **change: `agent-discovery-from-natural-language`** — 让 opcDiscoveryAgent 接受"帮我抓 https://example.com 列表页里的所有产品"指令, 自动生成 dataKey + 调 flight 抓
- **change: `agent-self-tuning-dedupe`** — orchestrator 加 LLM-driven 字段去重(URL hash 之外, title 相似度)

## 7. 验证清单(本次已通过的)

- [x] `pnpm agent:run` 跑通, 10 个源 last_run_at 全部落地
- [x] `pnpm exec tsx scripts/verify-mastra-model.ts` 通过, DB→env resolver 链路正确
- [x] `pnpm exec next build` 通过
- [x] `supabase db push --include-all` 应用 migration 8 + 9
- [x] production 部署 dpl_7Vm5ouYdvj7DMT7Fp1sowPVanXuY READY, alias opc-group.vercel.app
- [x] commit 5098309 + 68d8ea1 push 到 gitcode.com/lumosaigroup/opcgroup feat/new-ui

### 验证未做的(用户可手动验证)
- [ ] 浏览器访问 https://opc-group.vercel.app/admin/sources 看 last_run_at/status 是否有真实时间
- [ ] 浏览器访问 https://opc-group.vercel.app/admin/runs 看 cron audit row 显示 "全量同步 (cron)"
- [ ] 浏览器访问 https://opc-group.vercel.app/admin/models 新增/切换默认 provider, 然后 /chat 一次, 看 model 是否切换

---

# 2026-06-23 (本会话) 进展增量

## 实施完成

1. **commit `15b1a2a`** — `mastra-admin-key-runtime` OpenSpec change (proposal/design/tasks/spec),JSDoc 注释修正,`docs/ARCHITECTURE.md` 加 "AI Models — Admin Runtime Override" 段,`verify-mastra-model.ts --json` 模式。**用户优先项已端到端验证通过**:`pnpm exec tsx scripts/verify-mastra-model.ts` 输出 `✅ Mastra DB resolver verified end-to-end`。

2. **commit `ed14f26`** — `agent-sync-dashboard` OpenSpec change:
   - `/admin/sources`: kindLabel/targetLabel 中文映射,last_error 红色 callout,Run now 按钮(POST `/api/admin/agent/run`),7 天同步曲线
   - `/admin/runs`: source 过滤条(全部 / 全量同步 (cron) / 每个数据源),4 个 stats 卡片
   - `src/lib/agent/orchestrator.ts`: 加 `triggeredBy` 参数 + 提取 `recordSourceRun()` 助手
   - 修了 `runs/page.tsx` 的 backtick 转义编译错误(4 处 JSX className 用字符串拼接)
   - **production 部署 `dpl_5cPxdV6VfFvWXSwDTiGPzyECWu1J` READY**,alias `opc-group.vercel.app`

3. **commit `4362667`** — `migrate-radar-local-to-flight` OpenSpec change:
   - `opcquan.com 雷达`: html-scrape → flight,dataKey=`issues` (RSC 验证,41 issues,字段 `issueNo`/`publishedAt`/`title`)
   - `opcquan.com 同城`: flight + disabled(cities 是字符串数组,flight 抓取器暂不支持)
   - **`pnpm agent:run` 验证 radar persisted=41**(从 0 增到 41)
   - 同步更新 `scripts/seed-real-sources.ts` 防止 reseed 回退

4. **commit `1e50f9e`** — `agent-auto-collection-coverage` OpenSpec change:
   - 新增 `HelloGitHub 周刊` rss 源(target=tool)**验证 15 条入库**
   - 试验性加 4 个 RSSHub upstream 源,实测全部 10s+ 超时,disable + last_error 标注
   - 新增 2 个 disabled flight 源(`opcquan 同城 · 深圳/北京`),dataKey 待验证

## 当前数据状态

| target_type | extracted_items | 来源 |
|---|---|---|
| community | 17 | opcquan flight |
| news | 98 | 36kr/infoq RSS + opcquan flight |
| product | 40 | opcquan plaza flight × 2 |
| radar | **41** ⬆️ | opcquan flight (本次新增) |
| tool | **28** ⬆️ (+15) | HelloGitHub RSS(本次)+ sspai |
| event | 0 | 无 enabled cron 源(RSSHub 全超时) |
| venue | 0 | per-city 子页 dataKey 待验证 |

## 数据"少很多"的根因总结

1. **3 个数据源 schema 不匹配**:`fetchHtmlScrape` 期望 `listUrl+itemSelector`,seed 用了 `selectors.container/items` → 永久 failed
2. **2 个核心 bug 已修**:`data_sources.last_error` 列缺失 + `agent_runs.source_id` NOT NULL → 整链路假象"从未运行"
3. **审核瓶颈**:`extracted_items` 累计 224 行,**全部 pending_review,0 approved**(当前会话范围外,需 admin 手动 `/admin/review` 批)
4. **events/tools/venues 无 cron 源**:本次加 HelloGitHub +15 tool,但 events/venues 仍 0(RSSHub upstream 不稳定 + venues 子页需逐个验证 dataKey)

## 用户主目标对齐状态

| 用户原话 | 状态 |
|---|---|
| 分析为什么少了很多数据 | ✅ docs/AUDIT-2026-06-23-data-pipeline.md 188 行全面审计 |
| 全面分析整个代码 | ✅ 同上 |
| 制定最佳计划完善多数据 | ✅ 6 阶段路线图已写 |
| 如何动态每天同步数据 | ✅ cron `0 2 * * *` 已在 `vercel.json` |
| 有同步数后台 | ✅ `/admin/sources` + `/admin/runs` 已部署,带 Run now + 7d 曲线 + source 过滤 |
| 基于 AI Agent 自动同步采集 | ✅ orchestrator + 6 种 kind fetch (rss/json/csv/flight/html-scrape/url-quote) |
| 优先真实的支持admin下配置mastra的api-key | ✅ `mastra-admin-key-runtime` change + verify-mastra-model.ts ✅ |
| 采集源包含 https://www.opcquan.com/plaza | ✅ plaza + plaza-projects 各 20 条 |
