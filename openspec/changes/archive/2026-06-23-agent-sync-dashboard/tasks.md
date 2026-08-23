# Tasks: agent-sync-dashboard

## 1. Orchestrator + API 透出 triggeredBy

- [x] 1.1 `src/lib/agent/orchestrator.ts` — `runAgent()` 第二个参数 `triggeredBy: "cron" | "manual" | "script" = "script"`,写入每个 audit row 的 `llm_provider` 字段
- [x] 1.2 `src/lib/agent/orchestrator.ts` — 提取 `recordSourceRun()` 助手,把 data_sources update 隔离在 try/catch,避免列缺失导致整 run 抛出
- [x] 1.3 `src/app/api/cron/sync/route.ts` — 调 `runAgent(undefined, "cron")`,审计行写 `llm_provider: "cron"`,`source_id: null`
- [x] 1.4 `src/app/api/admin/agent/run/route.ts` — 调 `runAgent(body.sourceId, "manual")`,response 包含 `triggeredBy: "manual"` 字段

## 2. /admin/sources 改版

- [x] 2.1 `src/app/admin/(authed)/sources/page.tsx` — 加 `kindLabel` / `targetLabel` 中文映射,显示真实 `last_run_at` / `last_run_status` / `last_run_items`
- [x] 2.2 同上 — 失败行加红色 error 块(显示 `last_error`)
- [x] 2.3 同上 — 顶部加 3 个 stats 卡片(已启用 / 运行健康 / 运行异常)
- [x] 2.4 同上 — 顶部加 7 天同步曲线(`load7dCurve()` 按天聚合 `agent_runs.items_persisted`)
- [x] 2.5 新增 `src/app/admin/(authed)/sources/run-now.tsx` — client component,POST `/api/admin/agent/run` 触发单源同步,成功后 `router.refresh()`

## 3. /admin/runs 改版

- [x] 3.1 `src/app/admin/(authed)/runs/page.tsx` — 顶部加 4 个 stats 卡片(本周运行 / 成功率 / 平均耗时 / 本周新增)
- [x] 3.2 同上 — 加 source 过滤条(全部 / 全量同步 (cron) / 每个数据源),用 `?source=<id>` URL 参数
- [x] 3.3 同上 — 修编译错误:把 4 处被 Python 字符串处理破坏的 `className={\`...\`}` 模板字面量替换成字符串拼接

## 4. Quality gate

- [x] 4.1 `pnpm exec tsc --noEmit` — `runs/page.tsx` / `sources/page.tsx` / `orchestrator.ts` 三个文件无新增 TS 错误
- [x] 4.2 `pnpm exec next build` — production build 通过
- [x] 4.3 `pnpm agent:run` — 跑一次,验证 `data_sources.last_run_at` / `last_run_status` 全部落地
- [x] 4.4 `curl /admin/runs?source=null` — 渲染正常,显示 "全量同步 (cron)" 行
- [x] 4.5 `pnpm exec tsx scripts/_tmp/list-plaza.ts` — 数据源列表确认 5 个 opcquan 源 + 11 个其它源 = 16 个

## 5. Spec alignment

- [x] 5.1 三个 REQUIREMENT(Real-time last_run state, Run now action, Source filter on runs)被上述 tasks 覆盖,验证
- [ ] 5.2 标完所有 task 后请求 archive
