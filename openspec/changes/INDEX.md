# OPC Group 改造计划 INDEX（4 个 OpenSpec changes）

> 父目标：`[$comet-open] 继续完善构建最佳opc创业生态，整个ui具有活力，制定完善改造计划`
> 计划日期：2026-06-27
> 状态：4 个 change 全部 `phase: open`，proposal/design/tasks done，`comet-guard` 全部 PASS

## 4 个 change 一览

| change | 范围 | 关键决策 | 估算 |
|---|---|---|---|
| [`ops-admin-polish`](./ops-admin-polish/) | 22 admin 页 + 5 死路由 redirect + form 字段 + sidebar | P0 = admin 三态（22 page 0 loading/error） | 22 task / 6 phase |
| [`ui-vitality-refresh`](./ui-vitality-refresh/) | 全站 UI 焕新（动效/玻璃/暗色/排版） | CSS-only 路径（不引 framer-motion）；dark: 1/48 → 48/48 | 21 task / 5 phase |
| [`content-ecosystem-density`](./content-ecosystem-density/) | 30+ 真实源 + orchestrator 加并发 + LLM 评分加上下文 | 串行 for → pLimit(8)；复用 fingerprint likes | 28 task / 7 phase |
| [`user-engagement-loop`](./user-engagement-loop/) | 4 表 migration + 公开用户主页 + 评论 + 推荐 | likes 用 fingerprint 复用现有；follows/comments 混合 | 27 task / 7 phase |

## 推荐推进顺序（基于依赖 + ROI + 风险）

1. **🥇 `ops-admin-polish`** (P0) — 修 5 死路由 + 22 页三态 + dashboard 缓存
   - **理由**: 最大真实缺口（22 page 0 loading），改动小、风险低、立刻可见效
   - **依赖**: 无
   - **预计 commit 数**: 8-12

2. **🥈 `ui-vitality-refresh`** (P1) — CSS-only 动效 + dark 覆盖 48/48
   - **理由**: 直接呼应"整个ui具有活力"；CSS-only 0 依赖；与 ops-admin-polish 正交
   - **依赖**: 无（与 ops-admin-polish 视觉正交，可并行）
   - **预计 commit 数**: 10-15

3. **🥉 `content-ecosystem-density`** (P1) — 串行→pLimit(8) + 30 源 + LLM prompt 升级
   - **理由**: 数据流是 agent 的血液；orchestrator 改并发是单点优化（高 ROI）
   - **依赖**: 无（数据源独立）
   - **预计 commit 数**: 12-18

4. **`user-engagement-loop`** (P2) — 4 表 migration + 主页 + 评论
   - **理由**: 唯一涉及新表 + RLS；扩展现有 product_likes 风险低
   - **依赖**: 无（4 表 1 个 migration 原子）
   - **预计 commit 数**: 15-20

## 关键约束（来自 `AGENTS.md` §6 + 用户偏好）

- **不要 push** 到 `feat/new-ui` 除非显式指令（保持分支不动）
- **commit 前 stash** session noise（admin-*.png / .codegraph/ / supabase/.temp/）
- **真实验证 > 分析**：每步用 curl/Playwright 验证，不靠推断
- **最佳最小方式**：可逆的小改动优先，避免大重构
- **独立可切换 panel**：sidebar 改造默认走 localStorage 切换

## 推进方式

每个 change 走完整 Comet 5 阶段：`/comet-open` → `/comet-design` → `/comet-build` → `/comet-verify` → `/comet-archive`。

`/comet-design` 是交互式（Superpowers `brainstorming` 技能），需用户显式触发：
```
/comet-design ops-admin-polish
/comet-design ui-vitality-refresh
/comet-design content-ecosystem-density
/comet-design user-engagement-loop
```

## 当前 git 状态

```
78c2d80  refine(ops-admin-polish): 用 2026-06-27 实时 HTTP 验证修正 5 真 404 诊断
e6998fd  refine(user-engagement-loop): file:line 精度 + 修正 fingerprint 假设
3b7bb36  refine(ui-vitality-refresh): file:line 精度 + 修正 framer-motion 假设
a178dda  refine(content-ecosystem-density): file:line 精度
8577ead  refine(ops-admin-polish): file:line 精度（已被 78c2d80 覆盖）
32c961b  docs(agent): AGENT_MASTRA_CURRENT_STATE 160 行
5cf1f8e  chore(openspec): 4 个 .comet.yaml 完整 schema
154d752  chore(openspec): 4 个改造 change + ASCII 架构图
d43d75b  docs(agents): publish.sh v4.1 固化（基线）
```

`feat/new-ui` 比 `d43d75b` 领先 **8 个 commit**，全部已 `comet-guard` 验证 PASS，未 push。
