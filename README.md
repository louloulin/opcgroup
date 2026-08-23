# OPC Group · 国内最全的一人公司（OPC）社区信息平台

<p align="center">
  <strong>一人公司 · 独立开发者 · AI Agent · 同城 · 广场 · 资讯 · 雷达 · 市场</strong><br/>
  <sub>Next.js 16 · React 19 · Supabase · Mastra AI · Capacitor (Android/iOS/HarmonyOS)</sub>
</p>

<p align="center">
  <a href="#快速开始"><img alt="Quick Start" src="https://img.shields.io/badge/quick%20start-5%20min-22c55e?style=for-the-badge"></a>
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/github/license/opcgroup/opc-group?style=for-the-badge"></a>
  <a href="https://opc-group.vercel.app"><img alt="Live" src="https://img.shields.io/badge/live-opc--group.vercel.app-000?style=for-the-badge&logo=vercel"></a>
  <a href="docs/ARCHITECTURE.md"><img alt="Architecture" src="https://img.shields.io/badge/docs-architecture-0ea5e9?style=for-the-badge"></a>
</p>

<p align="center">
  <a href="https://github.com/opcgroup/opc-group/actions"><img alt="CI" src="https://img.shields.io/badge/CI-main-22c55e?style=flat-square&logo=githubactions&logoColor=white"></a>
  <a href="#部署"><img alt="Vercel" src="https://img.shields.io/badge/deploy-vercel-000?style=flat-square&logo=vercel"></a>
  <a href="https://supabase.com"><img alt="Database" src="https://img.shields.io/badge/db-supabase-3ecf8e?style=flat-square&logo=supabase&logoColor=white"></a>
  <a href="#ai--mastra"><img alt="Mastra" src="https://img.shields.io/badge/AI-Mastra-ff6b35?style=flat-square"></a>
  <img alt="Next 16" src="https://img.shields.io/badge/Next.js-16-000?style=flat-square&logo=nextdotjs">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-149eca?style=flat-square&logo=react&logoColor=white">
  <img alt="TS 5" src="https://img.shields.io/badge/TypeScript-5-3178c6?style=flat-square&logo=typescript&logoColor=white">
  <img alt="Tailwind 4" src="https://img.shields.io/badge/Tailwind-4-38bdf8?style=flat-square&logo=tailwindcss&logoColor=white">
</p>

---

## 目录

- [为什么做这件事](#为什么做这件事)
- [特性矩阵](#特性矩阵)
- [15 分钟看效果](#15-分钟看效果)
- [快速开始](#快速开始)
- [架构](#架构)
- [AI / Mastra](#ai--mastra)
- [数据库](#数据库)
- [API](#api)
- [移动端 (Capacitor)](#移动端-capacitor)
- [部署](#部署)
- [配置](#配置)
- [开发约定](#开发约定)
- [测试](#测试)
- [安全性](#安全性)
- [性能与可观测性](#性能与可观测性)
- [路线图](#路线图)
- [常见问题](#常见问题)
- [贡献](#贡献)
- [许可证](#许可证)
- [致谢](#致谢)
- [联系](#联系)

---

## 为什么做这件事

> 一人公司（One Person Company，简称 OPC）在国内正在以年均三位数速度增长。
> 但创业者找不到圈子、社区找不到开发者、AI Agent 没有可信的知识入口。

**OPC Group** 把这三件事缝到同一个产品里：

1. **可被检索的事实层** — 全国 OPC 社区、产品、资讯、雷达（周刊）、活动、工具、场地；带评分、去重、24h 幂等的浏览与点赞埋点。
2. **可对话的 AI 层** — 基于 Mastra 的 chat / curator / discovery 三个 agent，记忆/MCP/工作流齐备，AI 不只陪聊，还能持续抓取并写库。
3. **可装到口袋里的壳** — Capacitor 同时打 Android / iOS / HarmonyOS；启动时自动检测原生运行环境。

[查看实时站点](https://opc-group.vercel.app) · [阅读架构详解](docs/ARCHITECTURE.md) · [OpenSpec 变更集](openspec/changes/)

## 特性矩阵

| 域 | 功能 | 关键表 / RPC | 状态 |
| --- | --- | --- | --- |
| **社区** | 全国 OPC 社区目录 + 详情 + FAQ | `communities`, `community_faqs`, `record_community_view` | ✅ |
| **广场** | 创业者产品列表 / 城市筛选 / 排序 / 点赞 | `products`, `product_likes`, `like_product` | ✅ |
| **资讯** | 分类列表 / 详情 / 浏览埋点 | `news`, `record_news_view` | ✅ |
| **雷达** | 周刊列表 / 详情 / 浏览埋点 | `radar_issues`, `radar_items`, `record_radar_view` | ✅ |
| **同城** | 城市聚合 + 主理人入口 | `communities` (by city) | ✅ |
| **数据** | 实时指标 + Top 10 城市 + Top 8 标签 | `recharts` | ✅ |
| **搜索** | 跨社区/产品/资讯，搜索历史埋点 | `record_search`, `search_history` | ✅ |
| **入驻** | 注册表单 + Zod + honeypot + 速率限制 | `submit_registration`, `registrations` | ✅ |
| **设计系统** | 自定义主题色 + 暗色模式 + 响应式 + shadcn/ui | `globals.css`, `theme-provider` | ✅ |
| **SEO** | SSR/SSG + Open Graph + sitemap | `sitemap.ts`, JSON-LD | ✅ |
| **AI 聊天** | 流式对话 + 多模型切换 + 记忆 | `chat_history`, `/api/chat`, `/api/chat-v2` | ✅ |
| **AI Agent** | Discovery / Curator / Workflows / Evals | `agent_runs`, `data_sources`, `review_queue` | ✅ |
| **市场 v1** | Listings / Quotes / Orders / Review / Auto-bid | 8 个 `/api/v1/marketplace/*` | ✅ |
| **管理后台** | 内容审核 / 模型管理 / Agent 控制 / 用户管理 | `/admin/*` | ✅ |
| **移动端** | Capacitor 同步打 Android/iOS/HarmonyOS APK/IPA/HAP | `android/`, `ios/`, `harmonyos/` | ✅ |

## 15 分钟看效果

不需要数据库、不需要 API key，零依赖：

```bash
git clone https://github.com/opcgroup/opc-group
cd opc-group
pnpm install --ignore-scripts
pnpm dev          # → http://localhost:3010
```

`Safe*` 数据服务在没有 `SUPABASE_URL` 时自动回退到 `src/lib/data.ts` 静态数据集，首页、社区、广场、资讯、雷达全部可以浏览。

接 Supabase（推荐）：

```bash
# 1. 装 Supabase CLI
brew install supabase/tap/supabase
# 2. 启动本地栈（Postgres + Auth + PostgREST + Realtime + Storage）
pnpm db:start
# 3. 应用迁移 + seed
pnpm db:reset
# → 自动写入 .env.local
pnpm dev
```

## 快速开始

### 环境要求

- **Node.js** ≥ 20
- **pnpm** ≥ 11.5 (`npm i -g pnpm@11.5.1`)
- **Docker Desktop**（仅本地 Supabase 需要）
- **Supabase CLI**（仅本地 DB 需要）

### 克隆 & 安装

```bash
git clone https://github.com/opcgroup/opc-group
cd opc-group
pnpm install --ignore-scripts
cp .env.example .env.local  # 如有
```

### 三种运行模式

| 模式 | 命令 | 说明 |
| --- | --- | --- |
| **纯前端** | `pnpm dev` | 用 `src/lib/data.ts` 静态数据，CI / 预览 / 离线也能跑 |
| **本地 Supabase** | `pnpm db:start && pnpm db:reset && pnpm dev` | Docker 启动 7 张内容表 + 6 个 RPC |
| **托管 Supabase** | 设置 `.env.local` 中的 URL + anon key + service role key | 生产配置 |

### 常用脚本

```bash
pnpm dev                 # 启动开发服务器
pnpm build               # 生产构建
pnpm start               # 启动生产服务器
pnpm lint                # ESLint
pnpm db:start            # 启动本地 Supabase
pnpm db:stop             # 停止本地 Supabase
pnpm db:reset            # 重置（drop + replay + seed）
pnpm db:types            # 重新生成 src/lib/database.types.ts
pnpm db:studio           # 打开 Studio (http://127.0.0.1:54323)
pnpm db:smoke            # 端到端冒烟（行数 + RPC 自检）
pnpm agent:run           # 跑一次 Mastra discovery agent
pnpm agent:status        # 查看 agent run 状态
pnpm admin:create        # 创建管理员账号
pnpm build:app           # 打包 Capacitor 移动端
```

完整脚本列表见 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)。

## 架构

> 完整版（含 ASCII 架构图 / 数据流 / 部署拓扑）见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。

```
┌────────────────────────────────────────────────────────────────┐
│                       Visitor Browser                          │
│  Next.js 16 App Router  ·  React 19  ·  Tailwind v4  ·  shadcn │
└──────────┬──────────────────────────────────┬───────────────────┘
           │ SSR/SSG                         │ REST
           ▼                                  ▼
┌──────────────────────┐         ┌────────────────────────────┐
│ src/app/(main)/*     │         │ src/app/api/*              │
│  communities / plaza │         │  /chat /chat-v2 /mcp       │
│  news / radar / data │         │  /communities /products    │
│  profile / settings  │         │  /admin/* /v1/marketplace  │
└──────────┬───────────┘         └────────────┬───────────────┘
           │ Safe* data services              │ Mastra runtime
           ▼                                  ▼
┌──────────────────────┐         ┌────────────────────────────┐
│ src/lib/supabase     │         │ src/mastra/                │
│  client/server/admin │         │  agents/                   │
│  data-service        │         │   chat · curator · disc.   │
│  auth-persistence    │         │  workflows/                │
└──────────┬───────────┘         │   discover · enrich · …    │
           │                     │  tools/ + evals/           │
           │                     │  memory + mcp clients      │
           │                     └────────────┬───────────────┘
           ▼                                  │
┌─────────────────────────────────────────────┴────────────────┐
│                  Supabase (Postgres + Auth + RLS + RPC)      │
│  Tables: communities · products · news · radar_* · events   │
│          tools · venues · registrations · chat_history · …   │
│  RPCs (SECURITY DEFINER): submit_registration · like_product│
│          record_{community,news,radar}_view · record_search  │
└──────────────────────────────────────────────────────────────┘
           ▲                                  ▲
           │ Mastra Discovery 写入            │ 用户浏览/点赞/搜索
           │                                  │
┌─────────────────────────────────────────────────────────────┐
│   Capacitor shells (android/  ios/  harmonyos/)              │
└─────────────────────────────────────────────────────────────┘
```

## AI / Mastra

> 详细设计： [MASTRA_TOPLEVEL_DESIGN.md](MASTRA_TOPLEVEL_DESIGN.md) · [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

三层 AI 流水线（self-learning data platform）：

1. **Discovery Agent** — 抓 RSS / HTML / JSON / CSV / Flight；selector 自学习（`learn-selector`）
2. **Curator Agent** — 评分 / 分类 / 去重 / 向量相似 / 富化 / 入审
3. **Chat Agent** — 用户对话，多 provider（DeepSeek / OpenAI / 自定义），Mastra memory

支持工作流：`discover-workflow` · `enrich-workflow` · `health-check-workflow` · `weekly-radar-workflow` · `user-onboarding-workflow`。

质量门：每个候选入 `review_queue` 经人工/自动两道审核；`submit-review` 是唯一写入路径。

评估：`src/mastra/evals/` 提供 `chat-relevance` 与 `discovery-quality` 两个评分器。

## 数据库

- **23 个迁移**：从 `20260614000001_initial_schema` 到 `20260710000001_opcquan_data_parity`，时间序与依赖序一致。
- **7 张内容表 + 3 张写入追踪表** + 6 个 `SECURITY DEFINER` RPC。
- **完整 schema 与种子数据** 在 [supabase/](supabase/)，[supabase/seed.sql](supabase/seed.sql) 装载中文 demo 数据。
- **RLS** 在公共读路径开放（`grant_select_to_anon`），写入仅通过 RPC。

详情：[SUPABASE.md](SUPABASE.md) · [supabase/config.toml](supabase/config.toml)

## API

所有路由在 [src/app/api/](src/app/api/)：

| 分组 | 路由前缀 | 说明 |
| --- | --- | --- |
| Chat | `/api/chat`, `/api/chat-v2`, `/api/mcp` | 流式聊天 + Mastra MCP 接入 |
| 阅读 | `/api/communities`, `/api/news`, `/api/products`, `/api/radar` | 列表与详情 |
| 写入 | `/api/products/[id]/like`, `/api/register`, `/api/search-record` | 用户行为 |
| 调度 | `/api/cron/sync`, `/api/crawl`, `/api/search-index` | 服务端任务 |
| Admin | `/api/admin/*` | 服务端读写（service role） |
| v1 公共 | `/api/v1/community/*`, `/api/v1/marketplace/*`, `/api/v1/model-catalog`, `/api/v1/agents/auto-bid` | 对外签约 API |

完整方法 / 负载 / 错误码：[docs/API.md](docs/API.md)。

## 移动端 (Capacitor)

一次构建三个平台：

```bash
pnpm build:app   # → 同步 web out/ 到原生工程
```

- **Android**：[`android/`](android/) — Gradle 8 + AGP + Capacitor 8，APK 通过 `assembleRelease`
- **iOS**：[`ios/`](ios/) — Xcode 15 + CapApp-SPM Swift Package
- **HarmonyOS**：[`harmonyos/`](harmonyos/) — EntryAbility + Index page（脚手架阶段）

桥接层：[src/lib/capacitor/bridge.ts](src/lib/capacitor/bridge.ts) — 启动初始化、状态栏、震动、分享、原生回退。

## 部署

### Vercel（推荐）

```bash
HTTPS_PROXY=http://127.0.0.1:4780 HTTP_PROXY=http://127.0.0.1:4780 \
  vercel deploy --token <VERCEL_TOKEN> --prod --yes
```

环境变量（已配置）：

```
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
SUPABASE_JWT_SECRET
CRON_SECRET
```

### Supabase 生产

把本地 `supabase db reset` 的迁移推到远端：

```bash
supabase link --project-ref <ref>
supabase db push
```

完整步骤：[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)

## 配置

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | 推荐 | anon URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 推荐 | anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | 后台 | 仅服务端 |
| `SUPABASE_JWT_SECRET` | 本地 | 校验 anon JWT |
| `CRON_SECRET` | 推荐 | 保护 `/api/cron/*` |
| `MASTRA_MODEL_*` | 可选 | 自定义 LLM 提供方 |

空值 / 占位符触发 `Safe*` 静态数据回退，build 仍能通过。

## 开发约定

- **包管理**：pnpm（lockfile 锁定 918 个包）
- **测试**：`node --test tests/*.test.mjs`（Node 18+ 内置，零框架）
- **TS 检查**：`pnpm tsc --noEmit`
- **提交规范**：Conventional Commits（`feat|fix|chore|docs|refactor(scope): summary`）
- **分支**：`feat/new-ui` 默认；新工作开 `feature/YYYYMMDD/<slug>`
- **OpenSpec**：所有大于一个文件的特性必须先在 [openspec/changes/](openspec/changes/) 起草 proposal + design + tasks

完整规范：[CONTRIBUTING.md](CONTRIBUTING.md) · [AGENTS.md](AGENTS.md)

## 测试

```bash
node --test tests/                   # 跑全部 smoke 测试
pnpm db:smoke                        # 数据库冒烟（行数 + RPC）
pnpm tsc --noEmit                    # 类型检查
pnpm build                           # 生产构建（48 页全部 prerender）
```

CI 期望：

- ✅ `pnpm tsc --noEmit` 零新错误
- ✅ `pnpm build` 通过
- ✅ `node --test tests/` 通过
- ✅ `pnpm db:smoke` 通过

## 安全性

- **RLS**：所有公共读路径走 RLS；写入只能通过 `SECURITY DEFINER` RPC。
- **Honeypot + 速率限制**：注册表单双层防护（详见 [src/app/(main)/signup/page.tsx](src/app/(main)/signup/page.tsx)）。
- **Anon fingerprint**：所有埋点（点赞 / 浏览 / 搜索）使用 anon fingerprint 而非 PII。
- **Service role 隔离**：`SUPABASE_SERVICE_ROLE_KEY` 仅在服务端组件与 `/api/admin/*` 出现。
- **CSP / OG**：JSON-LD 与 OG 元数据走 `src/lib/metadata.ts`。

漏洞报告：security@opc-group.dev（或开 [private issue](https://github.com/opcgroup/opc-group/security/advisories/new)）。

## 性能与可观测性

- **48 页全部静态预渲染**（`next build`）— 首次内容绘制 < 200ms（Vercel edge）
- **图片**：`next/image` + `recharts` SSR / 客户端混合
- **埋点表**：`product_likes`, `search_history`, `view_log` 提供 24h 幂等的浏览 / 搜索 / 点赞统计
- **运行时**：Mastra workflow 写入 `agent_runs` / `audit_log`，admin 控制台实时拉取
- **Backup**：`supabase db dump` 与本地 `seed.sql` 双备份

## 路线图

> 详细进度：[openspec/changes/](openspec/changes/)

- [ ] **v0.2** — 完善市场 v1 公开 API；引入 `auto-bid` 端到端 E2E
- [ ] **v0.3** — HarmonyOS HAP 签名 + 真机调试
- [ ] **v0.4** — Agent 学习面板：把 selector 自学习结果可视化
- [ ] **v0.5** — 多语言（英文 / 日文）
- [ ] **v1.0** — SLA 9.9 + 开放 Marketplace + iOS TestFlight 公测

## 常见问题

- 启动失败： [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md)
- 部署相关： [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)
- 名词解释（OPC / Curator / Discovery）： [docs/GLOSSARY.md](docs/GLOSSARY.md)
- 设计决策： [MASTRA_TOPLEVEL_DESIGN.md](MASTRA_TOPLEVEL_DESIGN.md) · [ADMIN_ANALYSIS_2026-06-24.md](ADMIN_ANALYSIS_2026-06-24.md)

## 贡献

我们欢迎 PR、Issue、Discussion。任何贡献前请阅读：

- [CONTRIBUTING.md](CONTRIBUTING.md) — 工作流、commit 规范、必跑检查
- [AGENTS.md](AGENTS.md) — Agent 必读（无论你是 Codex / Claude / Cursor）
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — 社区公约

不要直接在 `feat/new-ui` 改；请从 `feat/new-ui` 拉 `feature/YYYYMMDD/<slug>` 分支。

## 许可证

[MIT](LICENSE) © OPC Group Contributors

## 致谢

- [Next.js](https://nextjs.org) · [Vercel](https://vercel.com)
- [Supabase](https://supabase.com) · [Postgres](https://postgresql.org)
- [Mastra](https://mastra.ai) · [MCP](https://modelcontextprotocol.io)
- [shadcn/ui](https://ui.shadcn.com) · [Radix UI](https://radix-ui.com)
- [Tailwind CSS](https://tailwindcss.com)
- [Capacitor](https://capacitorjs.com)

## 联系

- 站点： <https://opc-group.vercel.app>
- 仓库： <https://github.com/opcgroup/opc-group>
- Issues： <https://github.com/opcgroup/opc-group/issues>
- Discussions： <https://github.com/opcgroup/opc-group/discussions>

---

<sub>本 README 由社区维护。如发现过期信息，欢迎提 PR。</sub>
