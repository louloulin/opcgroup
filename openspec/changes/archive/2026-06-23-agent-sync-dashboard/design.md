# Design: agent-sync-dashboard

## Context

`/admin/sources` 和 `/admin/runs` 是 OPC Group admin 最常用的两个页面,用于判断 cron 同步是否健康、哪些数据源失败、能否手动重试。本 change 不引入新的业务能力,而是把上一轮 root-cause 修复(`data_sources.last_error` 列 + `agent_runs.source_id` nullable + `recordSourceRun()` 助手)真正"透出来"到 UI——同时让 admin 可以一键触发单源立即同步。

**当前状态(变更前)**:
- `/admin/sources` 只显示 `kind` 字符串(如 `html-scrape`、`url-quote`),不映射中文标签
- 失败后只显示一个空状态(因为 `last_run_at` 永远是 NULL,根因已修),admin 不知道发生了什么错误
- 没有 "Run now" 按钮,只能 SSH 上服务器跑 `pnpm agent:run <id>`
- 没有 7 天同步曲线,只能看到"今天"
- `/admin/runs` 只能按时间倒序看 100 条记录,无法按 source 过滤
- 手动 Run now 触发的运行在 `/admin/runs` 看不到(没有 audit row)

**约束**:
- 不改任何 DB schema(列已经齐了)
- 不改 cron 调度频率
- 不改 orchestrator 的核心循环,只让它支持 `triggeredBy` 元数据透出
- 不能引入新依赖(用现有的 supabase-js + lucide-react)
- admin UI 不做美化(只做最小可用)

## Goals / Non-Goals

**Goals**:
- `/admin/sources` 顶部加 7 天同步曲线(纯 CSS bar,无新依赖)
- `/admin/sources` 每行加 "Run now" 按钮,触发 `/api/admin/agent/run` 单源同步
- `/admin/sources` 卡片显示 `last_run_at` / `last_run_status` / `last_run_items` / `last_error`,失败时高亮红色 error 块
- `/admin/runs` 顶部加 source 过滤条(全部 + 全量同步 (cron) + 每个数据源一行)
- `/admin/runs` 顶部加 4 个 stats 卡片(本周运行 / 成功率 / 平均耗时 / 本周新增)
- `runAgent()` 支持 `triggeredBy: "cron" | "manual" | "script"`,在 audit row 的 `llm_provider` 字段透出
- `/api/admin/agent/run` response 包含 `triggeredBy` 字段,前端 Run now 按钮成功后调用 `router.refresh()`

**Non-Goals**:
- 不做批量 Run now(只支持单源)
- 不做 Run now 的进度条(后端是同步返回,加上 `maxDuration=120s` 够用)
- 不做实时推送(用 `router.refresh()` 拉取即可)
- 不做 admin auth 增强(用现有的 `requireUser("editor")`)

## Decisions

### Decision 1: "Run now" 用同步 HTTP + `router.refresh()`,不做 SSE

**Why**: orchestrator 同步返回 `results[]`,前端 `useTransition` 显示 loader,完成后 `router.refresh()` 触发 RSC 重新渲染。整个过程最长 120s(`maxDuration=120`),对单源同步来说够用。

**Alternatives considered**:
- SSE 流式返回进度 → 后端要改成 async generator,前端要读 stream,复杂度高,目前没有强需求
- 乐观更新 → 不知道 runs 何时落库,反而更难做

### Decision 2: 7 天曲线用纯 CSS bar,不用 chart 库

**Why**: 7 个数据点不需要 Chart.js / Recharts 那种重量级库。纯 div + `style={{ height }}` 就够,加载快、零依赖、跟 Tailwind 一致。

**Alternatives considered**:
- 引入 Recharts → 100KB+ bundle,只为 7 个柱子不划算
- 引入 shadcn chart → 需要额外配置,且 `CardHeader` 已有标准样式

### Decision 3: source 过滤用 `<a href="/admin/runs?source=...">`,不用 client filter

**Why**: server component 直接读 `searchParams`,纯 RSC 渲染,无需 client state。每个 link 是真正的 URL,可分享、可刷新、可后退。

**Alternatives considered**:
- Client `<select>` + `router.push()` → 多一次 hydration,无明显好处

### Decision 4: "全量同步 (cron)" 是 source filter 里的一个特殊项,URL 用 `?source=null`

**Why**: cron 触发的 audit row 现在 `source_id=NULL`(migration 已加 nullable),需要一种方式从普通 source 中区分。`/admin/runs` 看到 `source_id=null` 就显示"全量同步 (cron)"。

**Alternatives considered**:
- 单独建一个 cron_runs 表 → schema 变动,不值得
- 用一个 magic UUID → 容易跟真 source 冲突

## Risks

- **Risk 1**: Run now 按钮被滥用 → 已用 `requireUser("editor")` 拦截,editor 角色至少有 admin 控制
- **Risk 2**: 7d 曲线在低数据量时柱子高 4px 看起来突兀 → 用 `Math.max(4, ratio*100)` 兜底
- **Risk 3**: `/admin/runs?source=invalid-id` 不会出错,只是空列表 → 可接受,UI 显示 "暂无运行记录"

## Migration / Rollback

- 无 DB migration
- 无 env 变量变更
- 单 commit revert 即可
