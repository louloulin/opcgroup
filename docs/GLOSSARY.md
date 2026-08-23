# OPC Group · Glossary

> 项目里的高频术语，新人必看。

## 产品 / 业务

| 术语 | 全称 | 含义 |
| --- | --- | --- |
| **OPC** | One Person Company | 一人公司。Solo founder + 互联网工具的公司形态。 |
| **广场** | Plaza | `/plaza`：创业者产品展示区，类似 Product Hunt 的中文版。 |
| **雷达** | Radar | `/radar`：AI 每周自动汇编的资讯简报。 |
| **主理人** | Ambassador | 一个 OPC 社区 / 一个城市的运营负责人。 |
| **入驻** | Onboarding | 创业者注册产品 / 社区的流程，走 `/signup`。 |

## 技术

| 术语 | 含义 |
| --- | --- |
| **Safe\*** | `Safe*` 前缀的数据服务（如 `getCommunities`），在没有 Supabase env 时自动回退 `src/lib/data.ts`。 |
| **Mastra** | AI agent runtime，本项目用其做 chat / curator / discovery 三层。 |
| **MCP** | Model Context Protocol。Mastra 支持做 server 也支持做 client。 |
| **SECURITY DEFINER** | Postgres 函数标记，表示以函数 owner 身份执行，常用于绕过 RLS 提供受控写入。 |
| **RLS** | Row Level Security。Supabase 默认开启，控制行级读写。 |
| **RPC** | Remote Procedure Call。这里指 Postgres 函数，通过 `supabase.rpc(name, params)` 调用。 |
| **24h 幂等** | 用 `(anon_fingerprint, target_id, day_bucket)` 主键去重，点赞 / 搜索埋点用此模式。 |
| **1h 幂等** | 同上，bucket 是小时，浏览埋点用此模式（`record_*_view`）。 |
| **Anon fingerprint** | 浏览器匿名指纹，不存 PII，用于去重。 |
| **Discovery Agent** | 抓取层，从 RSS / HTML / JSON / CSV / Flight 拉候选。 |
| **Curator Agent** | 加工层，评分 + 分类 + 去重 + 入审。 |
| **Chat Agent** | 用户对话层，多模型 + 记忆 + tool call。 |
| **Selector 自学习** | `learn-selector` tool 记录 HTML 结构，下次抓同一源直接命中。 |
| **Review Queue** | `review_queue` 表，所有候选先入这里，由人或自动审核进主表。 |
| **Workspace** | pnpm workspace。本项目目前单包，配置已就位便于未来拆 monorepo。 |
| **Vercel Cron** | Vercel 自带的定时任务，通过 `vercel.json` 配置，触发 `/api/cron/*`。 |

## 运维

| 术语 | 含义 |
| --- | --- |
| **service role** | Supabase 绕过 RLS 的 key，仅服务端使用，绝不放 `NEXT_PUBLIC_*`。 |
| **anon key** | 公开的 client key，受 RLS 约束。 |
| **CRON_SECRET** | `/api/cron/*` 鉴权 token。 |
| **OpenSpec** | 内部 change spec 规范，路径在 `openspec/changes/<name>/`。 |
| **AGENTS.md** | 给 Codex / Claude / Cursor 等 Agent 看的统一指令（521 行）。 |
| **Comet** | 内部工作流框架（Open / Design / Build / Verify / Archive 五阶段）。 |

## 文件路径速查

| 路径 | 内容 |
| --- | --- |
| `src/app/(main)/*` | 用户侧主站 |
| `src/app/admin/*` | 管理后台 |
| `src/app/api/*` | REST 路由 |
| `src/lib/supabase/*` | Supabase 客户端 + 数据服务 |
| `src/lib/agent/*` | Mastra 应用层 |
| `src/mastra/*` | Mastra 框架层 |
| `src/components/ui/*` | shadcn 原语 |
| `src/components/<feature>/*` | 业务组件 |
| `supabase/migrations/*` | DDL 历史 |
| `supabase/seed*.sql` | 种子数据 |
| `scripts/*` | 运维 / 构建 / 调试脚本 |
| `tests/*` | node --test smoke |
| `docs/*` | 你正在读的这类文档 |
| `openspec/*` | 变更规范 |
