# OPC Group · Development Guide

> 日常开发的脚手架、约定、脚本清单。

## 1. 工具链

| 工具 | 版本 | 用途 |
| --- | --- | --- |
| Node.js | ≥ 20 | 运行时 |
| pnpm | 11.5.1 | 包管理（lockfile 已锁 918 个包） |
| TypeScript | 5.x | 类型检查 |
| Next.js | 16.2.9 | Web 框架 |
| Supabase CLI | latest | 本地 Postgres + Auth |
| Docker Desktop | latest | 本地 Supabase 依赖 |

可选：

- Xcode 15+（iOS 构建）
- Android Studio + Android SDK 34+（Android 构建）
- DevEco Studio（HarmonyOS 构建）
- Vercel CLI（部署）

## 2. 仓库结构

```
opc-group/
├── android/ ios/ harmonyos/     # Capacitor 原生工程
├── src/
│   ├── app/                     # Next.js App Router
│   │   ├── (main)/              # 主站路由组（含 tab bar / FAB）
│   │   ├── admin/               # 管理后台
│   │   └── api/                 # REST 路由
│   ├── components/              # UI 组件
│   │   ├── ui/                  # shadcn 原语
│   │   ├── navigation/          # tab bar、page transition
│   │   ├── home/                # 首页块
│   │   ├── charts/              # recharts 封装
│   │   ├── news/ radar/ plaza/ # 各 feature 块
│   │   └── admin/               # 后台块
│   ├── lib/
│   │   ├── supabase/            # 客户端 + 数据服务
│   │   ├── agent/               # Mastra 应用层
│   │   ├── auth/                # session
│   │   ├── capacitor/           # 原生桥接
│   │   └── utils.ts             # cn() 等
│   └── mastra/                  # Mastra 框架层
│       ├── agents/              # chat/curator/discovery
│       ├── workflows/           # 5 个工作流
│       ├── tools/               # 14 个工具
│       └── evals/               # 评分器
├── supabase/
│   ├── migrations/              # 23 个 DDL
│   ├── seed.sql                 # 中文 demo 数据
│   └── config.toml              # 本地栈配置
├── scripts/                     # 运维 / 调试 / 构建脚本
├── tests/                       # node --test smoke
├── public/                      # 静态资源
└── docs/                        # 详细文档
```

## 3. 脚本速查（`pnpm <script>`）

| 类别 | 命令 | 说明 |
| --- | --- | --- |
| Dev | `dev` / `build` / `start` / `lint` | Next.js 标准 |
| DB | `db:start` `db:stop` `db:reset` `db:seed` | 本地 Supabase 生命周期 |
| DB | `db:types` | 从 schema 重新生成 `src/lib/database.types.ts` |
| DB | `db:studio` | 打开 Studio |
| DB | `db:smoke` | 端到端连通性 + RPC 自检 |
| DB | `db:check` | 检查 env + 行数 |
| Agent | `agent:run` / `agent:status` | 跑一次 / 看状态 |
| Admin | `admin:create` / `admin:check` | 创建 / 校验管理员 |
| Build | `build:app` | 同步 web 到 Capacitor |
| Type | `tsc --noEmit` | 必跑 |

完整脚本含义：每个文件头部都有简短注释；CI 校验只跑 `pnpm tsc --noEmit` + `pnpm build` + `node --test tests/`。

## 4. 数据访问模式

### 4.1 读取

```ts
// 浏览器组件
import { getCommunities } from "@/lib/supabase/data-service";

const { data, error } = await getCommunities();
```

`getCommunities` 等 `Safe*` 函数有 Supabase env 时走 DB；没有时回退 `src/lib/data.ts` 的静态数据。

### 4.2 写入（浏览器）

浏览器写入只能走 RPC：

```ts
const { data, error } = await supabase.rpc("like_product", { p_id: 42 });
```

### 4.3 写入（服务端）

```ts
// src/lib/supabase/admin.ts
import { createAdminClient } from "@/lib/supabase/admin";
const supabase = createAdminClient();   // service role
```

## 5. 添加新功能的标准动作

1. **OpenSpec**：在 `openspec/changes/<name>/` 写 `proposal.md` + `design.md` + `tasks.md`
2. **DB**：如果加表 / 改 schema，生成 `supabase/migrations/YYYYMMDDNNNNXX_<name>.sql`
3. **类型**：跑 `pnpm db:types` 重新生成 `database.types.ts`
4. **数据层**：在 `src/lib/supabase/data-service.ts` 加 `get<Name>` / `list<Name>s`
5. **页面**：在 `src/app/(main)/<feature>/page.tsx` 加路由
6. **组件**：在 `src/components/<feature>/` 加块
7. **API**：如需外部调用，在 `src/app/api/<feature>/route.ts` 加
8. **样式**：尽量复用 `src/components/ui/*` 原语
9. **测试**：在 `tests/<feature>.test.mjs` 加 smoke
10. **Commit**：`feat(<feature>): ...` + body 描述 *why*

## 6. 调试技巧

### 6.1 看 Mastra agent 输出

```bash
pnpm agent:run           # 触发一次 discovery
# 看 src/lib/agent/orchestrator.ts 日志
```

### 6.2 改 SQL 后立即看效果

```bash
# 1. 写 supabase/migrations/20260823000001_xxx.sql
pnpm db:reset            # 重新应用所有迁移
pnpm db:types            # 同步类型
```

### 6.3 Capacitor 同步

```bash
pnpm build              # 先 build
bash scripts/build-app.sh   # 同步到 android/ios/
```

### 6.4 Supabase CLI 进阶

```bash
supabase status               # 看容器状态
supabase db diff              # 比较 schema 差异
supabase gen types typescript --local > src/lib/database.types.ts
```

## 7. 性能基线

| 指标 | 目标 |
| --- | --- |
| 首屏 LCP | < 2.0s (Vercel edge) |
| TTI | < 2.5s |
| Bundle size | < 250KB gzipped (per route) |
| `/api/*` P95 | < 300ms (excluding Mastra chat) |
| Mastra chat TTFT | < 1.5s (DeepSeek / OpenAI) |

## 8. 安全约束

- ❌ 不要在客户端组件 import `@/lib/supabase/admin`
- ❌ 不要把 `SUPABASE_SERVICE_ROLE_KEY` 暴露到 `NEXT_PUBLIC_*`
- ❌ 不要 `dangerouslySetInnerHTML` 未净化的内容
- ❌ 不要在 commit 里塞 `.env.local` / `.next/` / `node_modules/`

## 9. 提交前清单

- [ ] `pnpm tsc --noEmit` 通过
- [ ] `pnpm build` 通过
- [ ] `node --test tests/` 通过
- [ ] commit message 符合 Conventional Commits
- [ ] 没有未跟踪的 `admin-*.png` / `.codegraph/` / `supabase/.temp/`
- [ ] 改动文件 ≤ 200 行（多了拆 commit）
