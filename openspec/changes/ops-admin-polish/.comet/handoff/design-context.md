# Comet Design Handoff

- Change: ops-admin-polish
- Phase: design
- Mode: compact
- Context hash: b5c7f2e56c90347194e4b6cec741596f8fd1fd4dfaad6a46fd7114166cbee592

Generated-by: comet-handoff.sh

OpenSpec remains the canonical capability spec. This handoff is a deterministic, source-traceable context pack, not an agent-authored summary.

## openspec/changes/ops-admin-polish/proposal.md

- Source: openspec/changes/ops-admin-polish/proposal.md
- Lines: 1-28
- SHA256: 79e624a2a21197d24f42f0675a48af5ccf3f5de836ef9cd612f0e563951a38ba

```md
## Why

`ADMIN_ANALYSIS_2026-06-24.md` 已识别 5 个真 404 + 12+ 个 admin UI/UX 问题：表单字段不全、空态难读、dashboard 数据不实时、sidebar 漂移、加载态缺失。本次聚焦"修完已知问题 + dashboard 真实可读"。

## What Changes

- 修 5 个 404 路由：`/admin/radar_issues` / `/admin/content/{events,tools,venues}` 路径对齐
- 补 admin 全页 loading.tsx / error.tsx / empty-state
- `/admin` dashboard 真实可读：接入 `agent_runs` 最近 24h 数据 + 各 source 健康度
- 表单字段补全：events / tools / venues / communities 的 new / edit 表单
- sidebar 整理：去除 404 链接，按"运营 / 内容 / 智能体 / 系统"分组

## Capabilities

### New Capabilities
- `admin-dashboard-real`: dashboard 接入真实数据
- `admin-form-completeness`: 所有 CRUD 表单字段对齐 DB schema

### Modified Capabilities
- `admin-routing-fix`：本 change 涵盖该 spec 所有 5 个 requirement
- `source-kind-completeness`：补 flight + html-scrape 选项 UI

## Impact

- 23 个 admin 页面局部修复
- 5 个表单组件补字段
- `src/components/admin/sidebar.tsx` 重构
- `src/app/admin/page.tsx` 真实数据接入
```

## openspec/changes/ops-admin-polish/design.md

- Source: openspec/changes/ops-admin-polish/design.md
- Lines: 1-80
- SHA256: f554bb7780daffdb4efde35a346baac56af2d277602d352fba12fa9dd9a72bc8

```md
## Context（2026-06-27 **实时** HTTP 验证 + 代码审计）

**部署侧（已 curl 验证）**:
- 9 个核心路由全部 200
- sitemap.xml `<lastmod>` = `2026-06-27T02:30:11.156Z`（今天新鲜）
- 5 个 404 都是**死路由**（无人链接）: `/admin/radar_issues`, `/admin/content/{events,tools,venues}`, `/admin/dashboard`

**重要修正**（vs. 之前诊断）:
- **`/admin/content/{table}/new` 实际返回 200**（不是 404）— Next.js 动态路由 `[id]=new` 被 `content/[table]/[id]/page.tsx` 接管
- 之前 5 死路由被认为是"用户阻塞"，实际是**无人链接的 legacy URL**

**代码侧（已 grep/cat）**:
- 22 个 admin `page.tsx`（不是 19，含 3 个 nested: content/[table]/[id], review/[id], models/[id]/edit）
- **0** 个 `loading.tsx`、**0** 个 `error.tsx`（最大真实缺口）
- Dashboard `src/app/admin/(authed)/page.tsx` **已是真实**（`loadCounts()` 查 10 表 + `loadRecentActivity()` 查 agent_runs）
- Sidebar 写死在 `src/app/admin/(authed)/layout.tsx:9-42`
- Events/tools/venues form 在 `src/app/admin/(authed)/content/[table]/[id]/page.tsx`，SCHEMAS 缺字段

**对齐的现有 spec**：`admin-routing-fix`（4 个 requirement）— 由 Phase 1（redirects）覆盖

## Goals / Non-Goals

**Goals**:
- 5 死路由加 redirect（cleanup，**不阻塞**）
- 22 个 admin 页全部有 loading/error/empty 三态（**最大工作量**）
- dashboard 加 60s 缓存 + 7 天时序图 + source 健康度表
- events/tools/venues/radar form 字段补全
- sidebar 折叠状态 localStorage 持久化

**Non-Goals**:
- 不重做 admin UI 主题（等 ui-vitality-refresh）
- 不增加 admin 新页面
- 不改 RLS / auth 流程

## Decisions

### 1. 5 死路由用 next.config.ts redirect，不用新页面

**决策**: `next.config.ts` 加 `redirects()` 5 条 permanent redirect。  
**理由**: 死路由无人链接，加 redirect 是最低成本；新建 5 个 page.tsx 是浪费。  
**回退**: 如果 Phase 6.1 Playwright 发现有用户路径依赖这 5 个 URL，再升级为新页面。

### 2. admin 三态用文件级 `loading.tsx` / `error.tsx`（Next.js 约定）

**决策**: 不写 `<Suspense>` 包装，依赖 Next.js App Router 文件约定。  
**理由**: 22 个页面机械添加，零代码侵入；新页面自动继承。

### 3. dashboard 60s 缓存用 `unstable_cache` + `revalidatePath` 失效

**决策**: 包 `loadCounts()` / `loadRecentActivity()` 为 `unstable_cache(..., { revalidate: 60 })`；admin 写操作（approve/reject/toggle source）后调 `revalidatePath('/admin')`。  
**理由**: 服务端 60s 缓存零客户端成本；admin 操作后 ≤ 60s 可见。

### 4. form 字段补全在 `content/[table]/[id]/page.tsx:88` 的 SCHEMAS 加

**决策**: 4.2-4.5 直接编辑 SCHEMAS（不重构为 zod schema）。  
**理由**: 重构为 zod 是大改动（Phase 4.1 的"目标"），但**当前 SCHEMAS 是简单 Array**，最小改动是补字段；zod 重构放 Phase 4.1 之后再说。  
**风险**: SCHEMAS 字段顺序硬编码，新增字段插在中间会乱 → 用对象字面量补，保留顺序。

### 5. sidebar 折叠用 `localStorage`（4 个独立 key）

**决策**: `localStorage.getItem('admin-sidebar-collapsed-{section}')`，4 个 section 各一个 key。  
**理由**: 符合用户偏好"独立可切换 panel"，刷新后保留折叠状态。

## Risks / Trade-offs

- [Phase 1 redirect 与 dynamic route 冲突] → `next.config.ts` redirect 优先级高于 dynamic route，无冲突
- [Phase 2 三态覆盖 22 个 page 是大工作量] → 用 `scripts/audit-admin-states.mjs` 跟踪进度；每批 5 个 page 一并改
- [Phase 3 dashboard 60s 缓存看不到 admin 实时操作] → `revalidatePath` 主动失效
- [Phase 4 form 字段补全后无 zod 校验] → Phase 4.1 的 zod 重构是后续；当前靠 `<input type>` 基础校验

## 验证清单（Phase 6）

| 验证项 | 通过标准 | 工具 |
|---|---|---|
| 5 redirect 全 301 | curl -I 全 301 | curl |
| 22 admin 页全 200 | Playwright 自动化 | @playwright/test |
| dashboard metric 实时变 | 手动 disable 2 source | psql / Supabase dashboard |
| form 4 流程通 | Playwright 流程 | @playwright/test |
| `pnpm build` 通过 | 退出码 0 | shell |
| Lighthouse ≥ 90 | /admin 跑 Lighthouse | Lighthouse CLI |
```

## openspec/changes/ops-admin-polish/tasks.md

- Source: openspec/changes/ops-admin-polish/tasks.md
- Lines: 1-117
- SHA256: 4d3bc92b359f8623de6dc0f129fd0289bed6a41b621eb5eeb7d630a25f92597f

[TRUNCATED]

```md
## Tasks — file:line precise（基于 2026-06-27 **实时** HTTP 验证）

### 根因与现状（**2026-06-27 实时审计**）

**✅ 当前部署 9 个核心路由全部 200**:
```
$ for p in / /news /plaza /radar /communities /admin /admin/login /agents /sitemap.xml; do
    curl -o /dev/null -w "%{http_code} $p\n" $ALIAS$p
  done
200 /               200 /news           200 /plaza
200 /radar          200 /communities    200 /admin
200 /admin/login    200 /agents         200 /sitemap.xml
```

**📋 sitemap.xml `<lastmod>`**: `2026-06-27T02:30:11.156Z`（今天，构建新鲜）

**🔴 5 个 404（**不是阻塞**用户的链接，是死路由）**:
| 路径 | 状态 | 代码引用 | 严重度 |
|---|---|---|---|
| `/admin/radar_issues` | 404 | 0 处 | 低（无人链接） |
| `/admin/content/events` | 404 | 0 处 | 低 |
| `/admin/content/tools` | 404 | 0 处 | 低 |
| `/admin/content/venues` | 404 | 0 处 | 低 |
| `/admin/dashboard` | 404 | 0 处 | 低（已被 `/admin` 替代） |

**重要发现**：**`/admin/content/{table}/new` 实际返回 200**（不是之前诊断的 404）。Next.js 动态路由 `[id]=new` 被 `content/[table]/[id]/page.tsx` 接管，所以"新增"和"编辑"链接都正常工作。

**🎯 真正的优先级（基于实际影响）**:
- **Phase 1 (5 死路由)** → 降级为 P3（加 redirect 即可，不阻塞任何用户）
- **Phase 2 (admin 三态)** → **P0 最大缺口**（19 个 page.tsx，0 loading，0 error）
- **Phase 3 (dashboard 真实化)** → P1（dashboard 已是真实数据，缺缓存 + 时序图）
- **Phase 4 (form 字段补全)** → P1（events/tools/venues form 各缺 3-4 字段）
- **Phase 5 (sidebar polish)** → P2

### Phase 1: 5 死路由 redirect（P3，加 1 个 next.config.ts 改动）

- [ ] **1.1** `next.config.ts` 加 `redirects()` 5 条：
  ```ts
  async redirects() {
    return [
      { source: "/admin/radar_issues", destination: "/admin/radar", permanent: true },
      { source: "/admin/content/events", destination: "/admin/events", permanent: true },
      { source: "/admin/content/tools", destination: "/admin/tools", permanent: true },
      { source: "/admin/content/venues", destination: "/admin/venues", permanent: true },
      { source: "/admin/dashboard", destination: "/admin", permanent: true },
    ];
  }
  ```
- [ ] **1.2** 验证：5 个旧 URL 全部 `301` → 新 URL → 200
- [ ] **1.3** 跑 `pnpm build` 不破坏

### Phase 2: admin 三态（P0，**最大工作量**）

**当前缺口**（已 grep 确认）:
- `find src/app/admin -name loading.tsx` = **0**
- `find src/app/admin -name error.tsx` = **0**

**19 个 page.tsx**（已确认）: agent, architecture, audit, communities, content, events, models, news, products, radar, review, runs, settings, sources, tools, users, venues + 2 个 nested（content/[table]/[id], review/[id]）+ 2 个 models/new + models/[id]/edit + sources/new = 实际 22 个（**不是 19**）

- [ ] **2.1** 22 个 page.tsx 各自加 `loading.tsx`（用 `<Skeleton>` 复用 shadcn 组件）
- [ ] **2.2** 22 个 page.tsx 各自加 `error.tsx`（带"重试"按钮 + 错误码显示）
- [ ] **2.3** 列表页空态统一：替换 `events/page.tsx:33-35` 硬编码 `暂无赛事` → `<EmptyState icon=Calendar />`
- [ ] **2.4** 写 `scripts/audit-admin-states.mjs`：扫所有 admin page.tsx，报告哪个缺 loading/error/empty

### Phase 3: dashboard 真实化（P1，已部分完成）

**当前状态（已读 `src/app/admin/(authed)/page.tsx`）**:
- `loadCounts()` 并行查 10 张表（review/runs/src/products/news/communities/radar/events/tools/venues）✅
- `loadRecentActivity()` 查 agent_runs 最近 8 条 ✅
- 5 个 StatCard + AgentTrigger + ActivityFeed + 数据闭环 + AI Agent 介绍卡片 ✅
- **不是 mock**，已是真实数据

**待补全**:
- [ ] **3.1** `loadCounts()` / `loadRecentActivity()` 加 `unstable_cache(..., ['admin-dashboard'], { revalidate: 60 })`
- [ ] **3.2** 加 recharts 时序图：最近 7 天 `agent_runs.items_persisted` 折线（recharts 已依赖）
- [ ] **3.3** source 健康度表：按 `last_run_status` 分组列 `data_sources`（用 `<Table>` shadcn 组件）
- [ ] **3.4** admin 操作后 `revalidatePath('/admin')` 主动失效缓存

### Phase 4: form 字段补全（P1）

```

Full source: openspec/changes/ops-admin-polish/tasks.md

