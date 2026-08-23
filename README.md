# OPC Group

OPC Group 是国内最全的一人公司（OPC）社区信息平台。Next.js 16 + TypeScript + Tailwind v4 + shadcn/ui + Supabase (Postgres + Auth + RLS + RPC)。

## 功能模块

- **社区目录**：浏览/搜索/筛选全国 OPC 社区；详情页展示入驻指南、FAQ、入驻率
- **创业者广场**：产品列表；点赞（24h 幂等）
- **资讯中心**：文章列表/分类；详情页（view 计数埋点）
- **OPC 雷达**：周刊列表/详情（view 计数埋点）
- **同城**：城市聚合 + 主理人入口
- **数据统计**：实时指标 + Top 10 城市 + Top 8 标签
- **全站搜索**：跨社区/产品/资讯（搜索历史埋点）
- **创业者入驻**：注册表单 + Zod 校验 + honeypot + 速率限制
- **设计系统**：自定义主题色 + 暗色模式 + 响应式 + shadcn/ui
- **SEO**：SSR/SSG + Open Graph + sitemap

## 数据库设置（Supabase / Postgres）

本项目使用本地 Supabase（Docker）作为开发数据库，生产可换为托管 Supabase 或自建 Postgres。

### 前置要求

- Docker Desktop（用于本地 Supabase 栈）
- Supabase CLI（`brew install supabase/tap/supabase`）
- Node.js 20+

### 一键启动

```bash
cd opc-group
pnpm install --ignore-scripts
pnpm db:start        # 启动本地 Docker 栈（Postgres + Auth + PostgREST + Realtime + Storage）
pnpm db:reset        # 应用迁移 + seed
# supabase start 会输出 anon URL + keys；自动写入 .env.local
```

### 数据库脚本

```bash
pnpm db:start      # 启动本地 Supabase
pnpm db:stop       # 停止本地 Supabase
pnpm db:reset      # 重置 DB（drop + 重放所有迁移 + seed）
pnpm db:seed       # 仅 seed
pnpm db:types      # 从 schema 重新生成 src/lib/database.types.ts
pnpm db:studio     # 打开 Studio（http://127.0.0.1:54323）
pnpm db:smoke      # 端到端冒烟：行数检查 + RPC 自检
```

### 数据库架构

7 张内容表 + 3 张写入追踪表 + 6 个 SECURITY DEFINER RPC：

| 表 | 用途 |
| --- | --- |
| `communities` | 社区信息（TEXT 主键，保留可读 slug） |
| `community_faqs` | 社区 FAQ，联表查询 |
| `products` | 创业者广场产品 |
| `radar_issues` | 雷达刊期 |
| `radar_items` | 雷达条目 |
| `news` | 资讯 |
| `registrations` | 入驻申请 |
| `product_likes` | 点赞（24h 幂等去重） |
| `search_history` | 搜索历史（24h 幂等） |
| `view_log` | 浏览记录（1h 幂等） |

RPC：

- `submit_registration` — 注册（带校验）
- `like_product` — 点赞（幂等递增）
- `record_community_view` / `record_news_view` / `record_radar_view` — 浏览埋点
- `record_search` — 搜索历史

所有写入 RPC 都是 `SECURITY DEFINER`，anon 角色可直接调用（绕开 RLS，但仍受参数校验约束）。

### Fallback 行为

如果 `.env.local` 中的 Supabase 变量为空或占位符，`Safe*` 数据服务函数自动回退到 `src/lib/data.ts` 中的静态数据。这意味着：

- CI / 预览环境无需 Supabase 即可 build + run
- 第一次 clone 项目也能直接 `pnpm dev` 看 UI

## 开发

```bash
pnpm dev           # 启动 Next.js dev server
pnpm build         # 构建
pnpm start         # 启动 prod server
pnpm lint          # ESLint
pnpm db:smoke      # 数据库冒烟
```

## 部署

### Vercel 部署

项目已关联 Vercel（`prj_7gjkYAkdxAOZTdUnAYu9IOJIvMRu`），通过 Clash 代理部署。

**前置条件**：确保花禾 (Clash) 代理运行中（`127.0.0.1:4780`），Vercel Token 有效。

```bash
# 部署（preview）
HTTPS_PROXY=http://127.0.0.1:4780 HTTP_PROXY=http://127.0.0.1:4780 \
  vercel deploy --token <VERCEL_TOKEN> --yes

# 部署到生产
HTTPS_PROXY=http://127.0.0.1:4780 HTTP_PROXY=http://127.0.0.1:4780 \
  vercel deploy --token <VERCEL_TOKEN> --prod --yes
```

**Vercel 环境变量**（已配置）：`NEXT_PUBLIC_SUPABASE_URL`、`NEXT_PUBLIC_SUPABASE_ANON_KEY`、`SUPABASE_SERVICE_ROLE_KEY`、`CRON_SECRET`。

**Token 管理**：Token 过期后通过 GitHub OAuth 重新登录生成，Vercel Token 管理页：[https://vercel.com/account/tokens](https://vercel.com/account/tokens)。

线上地址：[opc-group.vercel.app](https://opc-group.vercel.app)
