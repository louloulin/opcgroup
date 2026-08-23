# OPC Group · Quickstart

> 5 分钟把项目跑起来。这一份比 README 更短。

## 1. 不连数据库（最快路径）

```bash
git clone https://github.com/opcgroup/opc-group
cd opc-group
pnpm install --ignore-scripts
pnpm dev
# → http://localhost:3010
```

`Safe*` 数据服务在缺 Supabase env 时自动用 `src/lib/data.ts` 的静态数据回退。社区、广场、资讯、雷达、首页全部能看。

## 2. 跑本地 Supabase（推荐）

需要 [Docker Desktop](https://docker.com) + [Supabase CLI](https://supabase.com/docs/guides/cli)。

```bash
brew install supabase/tap/supabase     # macOS
pnpm db:start                          # 启动 Docker 栈
pnpm db:reset                          # 应用迁移 + seed
# supabase start 自动把 anon/service_role key 写入 .env.local
pnpm dev
```

打开 <http://127.0.0.1:54323> 看 Supabase Studio。

## 3. 连托管 Supabase

```bash
# .env.local
NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...   # 仅服务端
SUPABASE_JWT_SECRET=super-secret-...
```

```bash
pnpm dev
```

## 4. 跑测试 / 烟测

```bash
node --test tests/        # 单元 smoke
pnpm db:smoke             # 数据库连通性 + RPC 自检
pnpm tsc --noEmit         # 类型检查
pnpm build                # 生产构建
```

## 5. 出错怎么办

看 [TROUBLESHOOTING.md](TROUBLESHOOTING.md)。
