# Brainstorm Summary

- Change: ops-admin-polish
- Date: 2026-06-27
- Source: design-context.md (hash b5c7f2e5...)

## 确认的技术方案

5-phase 增量改造，全部走"最佳最小方式"：

1. **Phase 1 · 5 死路由 redirect（P3）** — `next.config.ts` 加 `redirects()` 5 条 permanent redirect；不进新页面
2. **Phase 2 · admin 三态（P0，最大工作量）** — 22 个 page.tsx 各自补文件级 `loading.tsx` / `error.tsx`；列表空态统一用 `<EmptyState icon=...>`；配套 `scripts/audit-admin-states.mjs` 跟踪
3. **Phase 3 · dashboard 真实化（P1）** — `loadCounts()`/`loadRecentActivity()` 包 `unstable_cache(..., ['admin-dashboard'], { revalidate: 60 })`；recharts 时序图（最近 7 天 `items_persisted` 折线）；source 健康度表（按 `last_run_status` 分组）；admin 写操作后 `revalidatePath('/admin')` 失效
4. **Phase 4 · form 字段补全（P1，方案 C）** — 仅扩展 `content/[table]/[id]/page.tsx:88` 的 SCHEMAS 数组（+20 行）；**zod 重构留到新 change `admin-form-zod-rebuild`**
5. **Phase 5 · sidebar polish（P2）** — sidebar 折叠 4 个 section 各一个 localStorage key；移除 hardcoded "review" badge 改读 `review_queue.pending`

## 关键取舍与风险

| 决策 | 取舍 | 风险 |
|---|---|---|
| 5 死路由用 redirect 而非新页面 | 死路由无人链接，redirect 最低成本 | 若 Phase 6 Playwright 发现用户路径依赖这 5 个 URL，要升级为新页面 |
| 文件级 `loading.tsx`/`error.tsx` | 零侵入，新页面自动继承 | 22 page × 3 state = 66 文件机械改动，靠 audit 脚本盯进度 |
| dashboard `unstable_cache` 60s | 服务端零客户端成本 | admin 操作后 ≤ 60s 才可见，靠 `revalidatePath` 主动失效 |
| **Phase 4 = 方案 C（推荐）** | 仅扩 SCHEMAS，zod 推迟到新 change | 本 change 风险最低，zod 重构独立 design/build/verify/archive |
| sidebar localStorage 折叠 | 独立可切换 panel | 4 个 key 而非 1 个，命名约定需稳定 |

## 测试策略

- **Phase 6.1** Playwright 跑 22 个 admin 页（含 3 nested）全部 200
- **Phase 6.2** SQL 直接 disable 2 个 source，dashboard metric 实时变化验证
- **Phase 6.3** Playwright 流程：events/tools/venues 各自新建 + 编辑 + 删除
- **Phase 6.4** `pnpm build` 通过；`pnpm dev` ≤ 5s 启动
- **Phase 6.5** Lighthouse Performance ≥ 90（/admin 页）
- **每个 PR**：commit 前 `scripts/audit-admin-states.mjs` 报告缺哪个 state

## Spec Patch

无（OpenSpec delta spec `admin-routing-fix` + `source-kind-completeness` 已存在且正确；本 change 走的是 `admin-dashboard-real` + `admin-form-completeness` 的 New Capabilities，符合 proposal.md 描述）

## Out-of-Scope（明确延后）

- **admin-form-zod-rebuild**（新 change 候选）：把 7 张表 SCHEMAS 数组 → zod schema + `zodToFields()` 自动生成
- admin UI 主题焕新 → `ui-vitality-refresh`
- 30+ 真实数据源 → `content-ecosystem-density`
- 公开页用户互动 → `user-engagement-loop`
