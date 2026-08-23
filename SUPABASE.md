# Supabase / Postgres 集成说明

OPC Group 的数据库层完整接入 **Supabase（Postgres + Auth + RLS + RPC）**。
代码路径在 `src/lib/supabase/`，数据库 schema 在 `supabase/migrations/`。

## 当前状态（已验证 2026-06-18）

```
$ pnpm db:check
──── Supabase config check ────
  ✓ NEXT_PUBLIC_SUPABASE_URL      http://127.0.0.1:54321
  ✓ NEXT_PUBLIC_SUPABASE_ANON_KEY  eyJhbGciOiJIUzI1NiIs…
  ✓ SUPABASE_SERVICE_ROLE_KEY     eyJhbGciOiJIUzI1NiIs…
  ✓ SUPABASE_JWT_SECRET           super-secret-jwt-token…
──── DB reachability ────
  ✓ communities       120
  ✓ products          61
  ✓ news              25
  ✓ radar_issues      3
  ✓ radar_items       8
  ✓ events            0      ← 触发新的空状态 CTA
  ✓ tools             0      ← 触发新的空状态 CTA
  ✓ venues            1
✅ Supabase OK — all 8 tables reachable.
```

## 一键启动流程

```bash
cd opc-group
pnpm install --ignore-scripts
pnpm db:start         # 启动本地 Docker Supabase 栈
pnpm db:reset         # 应用迁移 + seed（120 社区 / 61 产品 / 25 资讯 / 3 雷达）
pnpm db:check         # 验证 .env.local + DB 可达性
pnpm db:smoke         # 端到端冒烟（行数 + RPC）
pnpm dev              # 启动 Next.js，访问 http://127.0.0.1:3000
```

> `supabase start` 的输出（API URL + keys）**不会**自动写入 `.env.local`——
> 你需要自己复制 supabase status 的输出到 `.env.local`，或者直接运行
> `pnpm db:env:write`（见下）。

## 自动写 .env.local

`scripts/db-env-write.mjs` 从 `supabase status` 解析 URL + 三个密钥，
写入 `.env.local`，覆盖占位符。

```bash
pnpm db:env:write    # 从当前 supabase status 抓取并写入 .env.local
```

## 数据库脚本

| 脚本 | 作用 |
| --- | --- |
| `pnpm db:start` | 启动本地 Supabase（Docker） |
| `pnpm db:stop` | 停止 |
| `pnpm db:reset` | drop + 重放迁移 + seed |
| `pnpm db:seed` | 仅 seed |
| `pnpm db:types` | 从 schema 重生 `src/lib/database.types.ts` |
| `pnpm db:studio` | Studio（http://127.0.0.1:54323） |
| `pnpm db:check` | 验证 `.env.local` 配置 + 8 张表可达 |
| `pnpm db:smoke` | 端到端：行数 + `record_search` RPC |
| `pnpm db:env:write` | 从 `supabase status` 写入 `.env.local` |

## 数据流架构

```
┌──────────────────────┐     createServerSupabase()     ┌──────────────────┐
│ Next.js Server       │ ─────────────────────────────► │ Supabase / PG    │
│ (page.tsx / route)   │ ◄───────────────────────────── │ (RLS + RPC)      │
│                      │     safeCommunities() 等        │                  │
│ get*Safe() 自动回退 ──┤                                │ 8 张表           │
│ ↓ 失败               │                                │ 6 个 RPC         │
│ src/lib/data.ts      │                                │ 全 anon 可读     │
└──────────────────────┘                                └──────────────────┘
```

- `safeXxx()` 函数（`src/lib/supabase/data-service.ts`）优先尝试 Supabase，
  失败时自动回退 `src/lib/data.ts` 中的静态数据。
- 这种 fallback 让 CI / 预览环境无需数据库即可 build + run。

## 数据表（8 张内容表）

| 表 | 行数（seed） | 用途 |
| --- | --- | --- |
| `communities` | 120 | OPC 社区（TEXT 主键 slug） |
| `community_faqs` | ~30 | 社区 FAQ，联表查询 |
| `products` | 61 | 创业者广场 |
| `news` | 25 | 资讯 |
| `radar_issues` | 3 | 雷达刊期 |
| `radar_items` | 8 | 雷达条目 |
| `events` | 0 | 赛事（用户/Agent 提交） |
| `tools` | 0 | 工具（同上） |
| `venues` | 1 | 场地（同上） |
| `registrations` | 0 | 入驻申请 |
| `product_likes` | 0 | 点赞（24h 幂等） |
| `search_history` | 0 | 搜索历史（24h 幂等） |
| `view_log` | 0 | 浏览埋点（1h 幂等） |

## RPC（6 个 SECURITY DEFINER）

| RPC | 入参 | 作用 |
| --- | --- | --- |
| `submit_registration` | name/email/city/... | 入驻申请 + 校验 |
| `like_product` | product_id + fingerprint | 点赞（幂等递增） |
| `record_community_view` | community_id | 浏览埋点 |
| `record_news_view` | news_id | 同上 |
| `record_radar_view` | radar_id | 同上 |
| `record_search` | query + source + result_count + fingerprint | 搜索历史 |

所有 RPC 都是 `SECURITY DEFINER`，anon 角色可直接调用（绕开 RLS，但仍受参数校验约束）。
迁移文件：`supabase/migrations/20260615000001_write_paths.sql`。

## 切换到托管 Supabase / 自建 Postgres

只需要把 `.env.local` 里的 4 个变量换成目标实例的值：

```bash
# 托管 Supabase：项目设置 → API
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...   # 仅服务端使用，勿暴露
SUPABASE_JWT_SECRET=...

# 或自建 Postgres + PostgREST：
# 用 supabase-cli 指向远程：`supabase link --project-ref xxx`
# 然后 `supabase db push` 应用迁移
```

之后跑一次 `pnpm db:types` 把 `database.types.ts` 与远端 schema 同步。

## 安全说明

- `.env.local` 已写入 `.gitignore`，不会被提交。
- `SUPABASE_SERVICE_ROLE_KEY` **只在服务端**使用（`server.ts` / `server-actions.ts`），
  永远不要 `NEXT_PUBLIC_*` 前缀暴露给浏览器。
- 生产部署：把 4 个变量配到 Vercel / Fly / Render 等的环境变量。
