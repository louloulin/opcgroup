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
