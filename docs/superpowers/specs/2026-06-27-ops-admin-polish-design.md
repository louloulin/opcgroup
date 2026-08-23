---
comet_change: ops-admin-polish
role: technical-design
canonical_spec: openspec
---

# ops-admin-polish — Technical Design

## Context

OPC Group admin 后台存在 12+ 个真实问题（详见 `ADMIN_ANALYSIS_2026-06-24.md`）。
2026-06-27 实时 HTTP 验证 + 代码审计已确认：
- **9 个核心路由 200**（首页/news/plaza/radar/communities/admin/admin.login/agents/sitemap.xml）
- **sitemap.xml lastmod = 2026-06-27T02:30:11.156Z**（今天，构建新鲜）
- **5 个真 404 但无人链接**：`/admin/radar_issues`, `/admin/content/{events,tools,venues}`, `/admin/dashboard`
- **22 个 admin `page.tsx`，0 个 `loading.tsx`，0 个 `error.tsx`** — 最大真实缺口
- Dashboard `src/app/admin/(authed)/page.tsx` 已接真实数据（`loadCounts()` 查 10 表 + `loadRecentActivity()` 查 `agent_runs`），缺缓存 + 时序图
- Sidebar 硬编码在 `src/app/admin/(authed)/layout.tsx:9-42`，未做折叠持久化
- events/tools/venues form 在 `content/[table]/[id]/page.tsx:88` 的 SCHEMAS 数组，缺字段

本 change 范围限于"修完已知问题 + dashboard 真实可读"，不含 UI 主题/数据源扩展/用户互动。

## Architecture Overview

```
                  ┌──────────────────────────────────────────────────────┐
                  │              ADMIN 后台 (Next.js App Router)          │
                  ├──────────────────────────────────────────────────────┤
                  │  /admin (dashboard)   /admin/login                     │
                  │  /admin/sources      /admin/runs       /admin/models  │
                  │  /admin/agent        /admin/audit      /admin/users   │
                  │  /admin/{events,tools,venues,communities,products,    │
                  │            news,radar,review,settings,content,        │
                  │            architecture}                               │
                  └──────────────────────────────────────────────────────┘
                                       │
       ┌───────────────────────────────┼───────────────────────────────┐
       │                               │                               │
       ▼                               ▼                               ▼
 ┌─────────────┐                ┌──────────────┐               ┌──────────────┐
 │ loading.tsx │                │  page.tsx    │               │ error.tsx    │
 │ (file-level)│                │  (22 个)     │               │ (file-level) │
 │  <Skeleton> │                │              │               │ + 重试按钮    │
 └─────────────┘                └──────┬───────┘               └──────────────┘
                                       │
                                       ▼
                            ┌─────────────────────────┐
                            │ unstable_cache 60s 缓存  │
                            │ (loadCounts + activity) │
                            └────────────┬────────────┘
                                         │
                ┌────────────────────────┼────────────────────┐
                ▼                        ▼                    ▼
       ┌─────────────────┐      ┌─────────────────┐   ┌──────────────────┐
       │  10 张表 COUNT  │      │  agent_runs 8   │   │ data_sources 健康 │
       │ (review/runs/..)│      │ 条最近活动       │   │ 度表 (Phase 3.3) │
       └─────────────────┘      └─────────────────┘   └──────────────────┘
                                         │
                                         ▼
                            ┌─────────────────────────┐
                            │ revalidatePath('/admin')│
                            │ (admin 写操作后主动失效) │
                            └─────────────────────────┘
```

## Decisions

### 1. 5 死路由用 `next.config.ts` `redirects()`（Phase 1）

```ts
// next.config.ts
async redirects() {
  return [
    { source: "/admin/radar_issues",    destination: "/admin/radar",   permanent: true },
    { source: "/admin/content/events",  destination: "/admin/events",  permanent: true },
    { source: "/admin/content/tools",    destination: "/admin/tools",   permanent: true },
    { source: "/admin/content/venues",  destination: "/admin/venues",  permanent: true },
    { source: "/admin/dashboard",        destination: "/admin",         permanent: true },
  ];
}
```

**理由**：5 个死路由 0 处引用（已 grep 确认），建 5 个新 page.tsx 是浪费。
**回退**：Phase 6.1 Playwright 发现有用户路径依赖 → 升级为新页面。

### 2. admin 三态用文件级 `loading.tsx`/`error.tsx`（Phase 2）

不写 `<Suspense>` 包装，依赖 Next.js App Router 文件约定。每个 page.tsx 旁加：
- `loading.tsx`：`<Skeleton>` 复用 shadcn 组件（`src/components/ui/skeleton.tsx`）
- `error.tsx`：客户端组件，`"use client"` + `error.reset()` 重试按钮 + 错误码
- 列表页空态：替换硬编码 `暂无赛事` 等为统一 `<EmptyState icon={...} />`

**新增脚本**：`scripts/audit-admin-states.mjs`
- 扫所有 `src/app/admin/**/page.tsx`
- 对每个 page 报告是否有 `loading.tsx`/`error.tsx` 同级文件
- 报告列表空态是否硬编码中文
- 退出码 1 = 有缺失，0 = 全覆盖
- 集成到 commit hook（pre-commit）

### 3. dashboard 60s `unstable_cache` + `revalidatePath`（Phase 3）

```ts
// src/app/admin/(authed)/page.tsx
import { unstable_cache } from "next/cache";

const loadCounts = unstable_cache(
  async () => { /* 10 张表并行 count */ },
  ["admin-dashboard-counts"],
  { revalidate: 60, tags: ["admin-dashboard"] }
);

const loadRecentActivity = unstable_cache(
  async () => { /* agent_runs 8 条 */ },
  ["admin-dashboard-activity"],
  { revalidate: 60, tags: ["admin-dashboard"] }
);

// admin 写操作后
import { revalidatePath } from "next/cache";
revalidatePath("/admin");
```

**新增**：recharts 时序图（最近 7 天 `agent_runs.items_persisted` 折线）
**新增**：source 健康度表（按 `last_run_status` 分组列 `data_sources`，用 shadcn `<Table>`）

### 4. form 字段补全 = 方案 C（推荐）：仅扩 SCHEMAS，zod 重构留到 `admin-form-zod-rebuild`

`src/app/admin/(authed)/content/[table]/[id]/page.tsx:88` 的 SCHEMAS 是 `Array<{name, label, type, ...}>`：
- events form 加 `capacity` (int), `price_range` (text), `tags` (text[]), `description` (text)
- tools form 加 `category`, `pricing`, `platforms` (text[]), `url`
- venues form 加 `type`, `capacity` (int), `price_range`, `amenities` (text[])
- radar 加入 SCHEMAS（当前 `ALLOWED_TABLES` 漏了 `radar_issues`）

**推迟到新 change `admin-form-zod-rebuild`**（不在本 change 范围）：
- `src/lib/admin/schemas.ts`：7 张表 zod schema
- `zodToFields(schema)` 工具：zod → SCHEMAS
- POST 端点改用 zod 校验

**理由**：本 change 风险最低，zod 重构独立 design/build/verify/archive。

### 5. sidebar 折叠 4 个 localStorage key（Phase 5）

```ts
// src/app/admin/(authed)/layout.tsx
useEffect(() => {
  const sections = ['ops', 'review', 'content', 'agents'];
  sections.forEach(s => {
    const stored = localStorage.getItem(`admin-sidebar-collapsed-${s}`);
    if (stored) setCollapsed(s, stored === 'true');
  });
}, []);

// 折叠时
localStorage.setItem(`admin-sidebar-collapsed-${section}`, String(collapsed));
```

**移除**：硬编码 "review" badge（动态从 `review_queue` 表读 pending 数）。

## File-by-File Changes

| Phase | 路径 | 改动 |
|---|---|---|
| 1 | `next.config.ts` | + `redirects()` 5 条 |
| 2 | `src/app/admin/**/loading.tsx` | **新增 22 个**（每个 page 同级） |
| 2 | `src/app/admin/**/error.tsx` | **新增 22 个**（每个 page 同级） |
| 2 | `src/app/admin/(authed)/{events,tools,venues,products,news,communities,review}/page.tsx` | 列表空态统一为 `<EmptyState>` |
| 2 | `scripts/audit-admin-states.mjs` | **新增**（审计脚本） |
| 3 | `src/app/admin/(authed)/page.tsx` | `unstable_cache` + `revalidatePath` + recharts + 健康度表 |
| 4 | `src/app/admin/(authed)/content/[table]/[id]/page.tsx` | SCHEMAS 数组 + 12-15 字段 |
| 5 | `src/app/admin/(authed)/layout.tsx` | sidebar 折叠 + localStorage |

## Risks / Trade-offs

| 风险 | 等级 | 缓解 |
|---|---|---|
| Phase 1 redirect 与 dynamic route 冲突 | 低 | `next.config.ts` redirect 优先级高于 dynamic route |
| Phase 2 22 page × 3 state = 66 文件机械改动 | 中 | `scripts/audit-admin-states.mjs` 跟踪；每批 5 个 page 一并改；pre-commit 强制 |
| Phase 3 60s 缓存看不到 admin 实时操作 | 低 | `revalidatePath` 主动失效 |
| Phase 4 form 字段补全后无 zod 校验 | 中 | `admin-form-zod-rebuild` 新 change 跟进 |
| Phase 5 sidebar 4 个 key 命名约定需稳定 | 低 | key 前缀 `admin-sidebar-collapsed-` + section 名 |

## Test Strategy

| 验证项 | 通过标准 | 工具 |
|---|---|---|
| Phase 1 · 5 redirect | 全部 301 → 200 | `curl -I` |
| Phase 2.1-2.2 · loading/error | 22 page 全部有同級文件 | `scripts/audit-admin-states.mjs` exit 0 |
| Phase 2.3 · 列表空态 | 7 个列表页无硬编码中文空态 | audit 脚本正则检查 |
| Phase 3 · dashboard 缓存 | disable 2 source → metric ≤ 60s 变化 | 手动 SQL + 等 60s |
| Phase 3 · revalidatePath | approve 1 item → dashboard ≤ 1s 变化 | Playwright 流程 |
| Phase 4 · form 4 流程 | events/tools/venues 各自新建+编辑+删除 | Playwright |
| Phase 5 · sidebar 折叠 | 刷新后折叠状态保留 | Playwright + localStorage |
| **Phase 6.4 · `pnpm build`** | 退出码 0 | shell |
| **Phase 6.5 · Lighthouse** | Performance ≥ 90（/admin 页） | `lighthouse --output=json` |

## Out-of-Scope（明确延后）

- **admin-form-zod-rebuild**（新 change 候选）：zod schema + `zodToFields()` 自动生成
- UI 主题焕新 → `ui-vitality-refresh` change
- 30+ 真实数据源 → `content-ecosystem-density` change
- 公开页用户互动（likes/follows/comments） → `user-engagement-loop` change
- RLS / auth 流程改造

## Spec Patch

无。OpenSpec delta spec `admin-routing-fix` + `source-kind-completeness` 已存在且正确；本 change 走的是 `admin-dashboard-real` + `admin-form-completeness` 的 New Capabilities，符合 `openspec/changes/ops-admin-polish/proposal.md` 描述。

## Implementation Plan（high-level）

5 phases × ~24 个 commit：
- **Phase 1** (1 commit)：`next.config.ts` redirects
- **Phase 2** (10-12 commits)：22 page 三态 + audit 脚本
- **Phase 3** (3 commits)：dashboard cache + 时序图 + 健康度表
- **Phase 4** (4 commits)：events/tools/venues/radar form 字段
- **Phase 5** (2 commits)：sidebar 折叠 + badge 动态化
- **Phase 6** (2 commits)：Playwright + Lighthouse
