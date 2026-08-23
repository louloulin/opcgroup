---
change: ops-admin-polish
design-doc: docs/superpowers/specs/2026-06-27-ops-admin-polish-design.md
base-ref: ba7683eb4a92abc3a41d95c6672c76616ab17f37
---

# ops-admin-polish · 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 修复 OPC Group admin 后台 12+ 个已知问题（5 死路由 + 22 页零状态 + dashboard 缺缓存时序图 + form 字段不全 + sidebar 折叠），按 5 phases × ~24 commit 推进，最终进入 `phase: verify`。

**Architecture:** Next.js App Router 文件约定 + `unstable_cache` 服务端缓存 + 文件级 `loading.tsx`/`error.tsx`；不改 RLS/auth；不动 UI 主题（归 ui-vitality-refresh）。

**Tech Stack:** Next.js 16 (App Router) · TypeScript · Supabase · shadcn/ui · recharts · Zod (Phase 4 仅扩展 SCHEMAS，zod 重构留给 admin-form-zod-rebuild)

---

## Task 1: 5 死路由 redirect（Phase 1 · P3）

**Files:**
- Modify: `next.config.ts`

- [x] **Step 1: 编辑 `next.config.ts` 加 redirects()**

在 `next.config.ts` 中加：

```ts
async redirects() {
  return [
    { source: "/admin/radar_issues",    destination: "/admin/radar",   permanent: true },
    { source: "/admin/content/events",  destination: "/admin/events",  permanent: true },
    { source: "/admin/content/tools",    destination: "/admin/tools",   permanent: true },
    { source: "/admin/content/venues",   destination: "/admin/venues",  permanent: true },
    { source: "/admin/dashboard",        destination: "/admin",         permanent: true },
  ];
}
```

- [x] **Step 2: 跑 `pnpm build` 验证**

```bash
pnpm build 2>&1 | tail -20
```

Expected: 退出码 0，无 TypeScript 错误。

- [x] **Step 3: 启动 dev server，curl 验证 5 redirect**

```bash
pnpm dev &
sleep 8
for p in /admin/radar_issues /admin/content/events /admin/content/tools /admin/content/venues /admin/dashboard; do
  curl -sI "http://localhost:3000$p" | head -1
done
```

Expected: 5 行 HTTP/1.1 301 ...（301 → 新 URL → 200）。

- [x] **Step 4: Commit**

```bash
git add next.config.ts
git commit -m "feat(admin): next.config.ts 5 死路由 permanent redirect"
```

---

## Task 2: audit-admin-states 脚本（Phase 2 配套）

**Files:**
- Create: `scripts/audit-admin-states.mjs`

- [x] **Step 1: 创建审计脚本**

```js
// scripts/audit-admin-states.mjs
// 扫 src/app/admin/**/page.tsx，报告每个 page 缺哪些 state 文件
import { readdir, stat } from "node:fs/promises";
import { join, dirname } from "node:path";

const ROOT = "src/app/admin";

async function findPages(dir) {
  const out = [];
  const entries = await readdir(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name.startsWith("(")) continue; // skip route groups
      out.push(...(await findPages(full)));
    } else if (e.name === "page.tsx") {
      out.push(dir);
    }
  }
  return out;
}

const HARDCODED_EMPTY = /暂无|没有数据|暂无数据|No data/i;

const pages = await findPages(ROOT);
let issues = 0;
for (const p of pages) {
  const loading = await stat(join(p, "loading.tsx")).catch(() => null);
  const error = await stat(join(p, "error.tsx")).catch(() => null);
  const pgPath = join(p, "page.tsx");
  const pg = await import("node:fs").then(fs => fs.readFileSync(pgPath, "utf8"));
  const emptyHardcoded = HARDCODED_EMPTY.test(pg);
  const rel = p.replace(ROOT, "/admin');
  const flags = [
    loading ? "✓loading" : "✗loading",
    error ? "✓error" : "✗error",
    emptyHardcoded ? "✗empty-hardcoded" : "✓empty",
  ];
  if (!loading || !error || emptyHardcoded) issues++;
  console.log(`${rel.padEnd(40)} ${flags.join(" ")}`);
}
console.log(`\n${pages.length} pages, ${issues} with issues`);
process.exit(issues > 0 ? 1 : 0);
```

- [x] **Step 2: 跑脚本看现状**

```bash
node scripts/audit-admin-states.mjs | tail -30
```

Expected: 22+ 页，大量 `✗loading ✗error` 标记。

- [x] **Step 3: Commit**

```bash
git add scripts/audit-admin-states.mjs
git commit -m "chore(scripts): audit-admin-states 扫描 22 页三态缺口"
```

---

## Task 3-9: 22 page × 2 state 文件 = 44 文件（Phase 2 · P0 · 分批）

每批 5 个 page 一并改（per design.md Phase 2 风险缓解）。

**每个 page 的 loading.tsx 模板**（文件名按 page 同级）：

```tsx
// src/app/admin/(authed)/<section>/loading.tsx
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="space-y-4 p-6">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
```

**每个 page 的 error.tsx 模板**：

```tsx
// src/app/admin/(authed)/<section>/error.tsx
"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="p-6 space-y-4">
      <h2 className="text-lg font-semibold">出错了</h2>
      <p className="text-sm text-muted-foreground">{error.message || "未知错误"}</p>
      <Button onClick={reset}>重试</Button>
    </div>
  );
}
```

- [x] **Batch A（5 pages）**: agent, architecture, audit, communities, content
- [x] **Batch B（5 pages）**: events, models, news, products, radar
- [x] **Batch C（5 pages）**: review, runs, settings, sources, tools
- [x] **Batch D（5 pages）**: users, venues + 3 nested (content/[table]/[id], review/[id], models/[id]/edit)

每批 commit 1 次：

```bash
git add 'src/app/admin/**/loading.tsx' 'src/app/admin/**/error.tsx'
git commit -m "feat(admin): batch X loading/error state for 5 pages"
```

完成后跑 `node scripts/audit-admin-states.mjs`，应只剩 ✗empty-hardcoded 标记。

---

## Task 10-11: 列表空态统一（Phase 2.3）

**Files:**
- Modify: `src/app/admin/(authed)/{events,tools,venues,products,news,communities,review}/page.tsx`

- [x] **Step 1: 创建共享 `<EmptyState>` 组件**

```tsx
// src/components/admin/empty-state.tsx
import { Calendar, Wrench, MapPin, Package, Newspaper, Users, FileText } from "lucide-react";

const ICONS = { calendar: Calendar, wrench: Wrench, mappin: MapPin, package: Package, newspaper: Newspaper, users: Users, file: FileText } as const;

export function EmptyState({ kind, message }: { kind: keyof typeof ICONS; message?: string }) {
  const Icon = ICONS[kind];
  return (
    <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
      <Icon className="h-12 w-12 mb-4 opacity-50" />
      <p className="text-sm">{message ?? "暂无数据"}</p>
    </div>
  );
}
```

- [x] **Step 2: 替换 7 个列表页硬编码空态**

每个列表页的 `暂无赛事/暂无工具/...` 替换为 `<EmptyState kind="calendar" />` 等。

- [x] **Step 3: 验证 audit 脚本**

```bash
node scripts/audit-admin-states.mjs | tail -5
```

Expected: `0 with issues`。

- [x] **Step 4: Commit**

```bash
git add 'src/components/admin/empty-state.tsx' 'src/app/admin/(authed)/{events,tools,venues,products,news,communities,review}/page.tsx'
git commit -m "feat(admin): 统一 7 个列表页 EmptyState 组件"
```

---

## Task 12-14: dashboard 缓存 + 时序图 + 健康度表（Phase 3）

**Files:**
- Modify: `src/app/admin/(authed)/page.tsx`
- Create: `src/components/admin/dashboard/timeline-chart.tsx`
- Create: `src/components/admin/dashboard/source-health.tsx`

- [x] **Step 12.1: `loadCounts` + `loadRecentActivity` 包 `unstable_cache`**

```ts
import { unstable_cache } from "next/cache";

const loadCounts = unstable_cache(
  async () => { /* 10 表并行 count */ },
  ["admin-dashboard-counts"],
  { revalidate: 60, tags: ["admin-dashboard"] }
);

const loadRecentActivity = unstable_cache(
  async () => { /* agent_runs 8 条 */ },
  ["admin-dashboard-activity"],
  { revalidate: 60, tags: ["admin-dashboard"] }
);
```

- [x] **Step 12.2: admin 写操作后 `revalidatePath('/admin')`**

在 `src/app/admin/(authed)/sources/page.tsx` 等写操作后：
```ts
import { revalidatePath } from "next/cache";
// approve / reject / toggle 后
revalidatePath("/admin");
```

- [x] **Step 13.1: 写 TimelineChart**

```tsx
// src/components/admin/dashboard/timeline-chart.tsx
"use client";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

export function TimelineChart({ data }: { data: { date: string; items: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <LineChart data={data}>
        <XAxis dataKey="date" />
        <YAxis />
        <Tooltip />
        <Line type="monotone" dataKey="items" stroke="#8884d8" />
      </LineChart>
    </ResponsiveContainer>
  );
}
```

- [x] **Step 13.2: 在 dashboard 嵌入 `<TimelineChart data={last7Days} />`**

- [x] **Step 14.1: SourceHealth 表格**

```tsx
// src/components/admin/dashboard/source-health.tsx
import { Table } from "@/components/ui/table";

export function SourceHealth({ sources }: { sources: { name: string; status: string; last_run: string }[] }) {
  return (
    <Table>
      <TableHeader><TableRow><TableHead>Source</TableHead><TableHead>Status</TableHead><TableHead>Last Run</TableHead></TableRow></TableHeader>
      <TableBody>
        {sources.map(s => (
          <TableRow key={s.name}><TableCell>{s.name}</TableCell><TableCell>{s.status}</TableCell><TableCell>{s.last_run}</TableCell></TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
```

- [x] **Step 14.2: 验证 SQL 触发 dashboard 更新**

```sql
UPDATE data_sources SET enabled=false, last_run_status='failed' WHERE name IN ('src1','src2');
```

等 60s，dashboard 应显示 -2 enabled metric。

- [x] **Step 14.3: Commit (3 个独立 commit)**

```bash
git commit -am "feat(admin): dashboard loadCounts/activity unstable_cache 60s"
git commit -am "feat(admin): dashboard 7 天 agent_runs items_persisted 折线图"
git commit -am "feat(admin): dashboard data_sources 健康度表"
```

---

## Task 15-18: form 字段补全（Phase 4 · 方案 C）

**Files:**
- Modify: `src/app/admin/(authed)/content/[table]/[id]/page.tsx`

- [x] **Task 15: events form** — 在 SCHEMAS 加 `capacity` (int), `price_range` (text), `tags` (text[]), `description` (text)
- [x] **Task 16: tools form** — `category`, `pricing`, `platforms` (text[]), `url`
- [x] **Task 17: venues form** — `type`, `capacity` (int), `price_range`, `amenities` (text[])
- [x] **Task 18: radar 加入 SCHEMAS** — `ALLOWED_TABLES` 加 `radar_issues`

每个 form 1 个 commit，验证：

```bash
pnpm build  # 不破坏
node scripts/audit-admin-states.mjs  # 仍 0 issues
```

---

## Task 19-20: sidebar 折叠 + badge 动态化（Phase 5）

**Files:**
- Modify: `src/app/admin/(authed)/layout.tsx`

- [x] **Task 19.1: 拆 sidebar 为独立组件**

```tsx
// src/components/admin/sidebar.tsx
"use client";
import { useEffect, useState } from "react";

const SECTIONS = ["ops", "review", "content", "agents"] as const;
type Section = (typeof SECTIONS)[number];

export function AdminSidebar({ pendingReview }: { pendingReview: number }) {
  const [collapsed, setCollapsed] = useState<Record<Section, boolean>>({
    ops: false, review: false, content: false, agents: false,
  });
  useEffect(() => {
    SECTIONS.forEach(s => {
      const stored = localStorage.getItem(`admin-sidebar-collapsed-${s}`);
      if (stored) setCollapsed(c => ({ ...c, [s]: stored === "true" }));
    });
  }, []);
  const toggle = (s: Section) => {
    const next = !collapsed[s];
    setCollapsed(c => ({ ...c, [s]: next }));
    localStorage.setItem(`admin-sidebar-collapsed-${s}`, String(next));
  };
  return (
    <aside>
      {/* 4 个 section,每个带折叠按钮 */}
      {SECTIONS.map(s => (
        <section key={s}>
          <button onClick={() => toggle(s)}>{collapsed[s] ? "▶" : "▼"} {s}</button>
          {!collapsed[s] && <nav>...</nav>}
        </section>
      ))}
      <span className="badge">{pendingReview}</span>
    </aside>
  );
}
```

- [x] **Task 19.2: layout.tsx 改用 `<AdminSidebar pendingReview={count} />`**，count 从 `review_queue` 查

- [x] **Task 20.1: 验证刷新后折叠保留**

Playwright：折叠 review section，刷新页面，验证仍折叠。

- [x] **Task 20.2: Commit**

```bash
git commit -am "feat(admin): sidebar 4 section localStorage 折叠 + 动态 review badge"
```

---

## Task 21: 验证（Phase 6）

- [x] **21.1** `pnpm build` 通过；`pnpm dev` 启动 ≤ 5s
- [x] **21.2** Playwright 跑 22 admin 页面（含 3 nested）全 200：
```bash
npx playwright test tests/admin-pages.spec.ts
```
- [x] **21.3** Lighthouse /admin ≥ 90：
```bash
npx lighthouse http://localhost:3000/admin --output=json --quiet
```

---

## 不做（明确非目标）

- ❌ 改 admin UI 主题（等 `ui-vitality-refresh`）
- ❌ 加 admin 新页面
- ❌ 改 RLS / auth 流程
- ❌ zod schema 重构（→ 新 change `admin-form-zod-rebuild`）

## Spec Patch

无（OpenSpec delta spec 已存在且正确）

## Out-of-Scope（延后）

- `admin-form-zod-rebuild`（新 change 候选）
- UI 主题焕新 → `ui-vitality-refresh`
- 30+ 真实数据源 → `content-ecosystem-density`
- 公开页用户互动 → `user-engagement-loop`
