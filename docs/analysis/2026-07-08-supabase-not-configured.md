# 2026-07-08 Supabase 本地配置诊断

## 结论

本次 `Supabase not configured` 的直接原因不是代码判断错误，而是当前 Codex worktree 缺少运行时环境文件 `opc-group/.env.local`。该文件被 `opc-group/.gitignore` 的 `.env*` 规则正确忽略，不会随 Git 分支、worktree 或远端推送自动同步。

当前已将主工作区的 `opc-group/.env.local` 复制到本 worktree，因此本 worktree 现在具备 Next.js 本地运行所需的 Supabase 变量；但这个文件包含密钥，仍然不应提交。

## 现象链路

`src/lib/supabase/server.ts` 通过 `isConfigured()` 检查：

- `NEXT_PUBLIC_SUPABASE_URL` 必须存在；
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` 必须存在；
- 两者不能是模板占位值 `your_project_url` / `your_anon_key`。

如果检查失败，`createServerSupabase()` 返回 `null`。随后 `src/lib/supabase/data-service.ts` 中多个数据读取函数会执行：

```ts
if (!supabase) throw new Error("Supabase not configured");
```

因此只要当前运行目录 `opc-group/` 下没有被 Next.js 读取到的 `.env.local`，服务端页面或 API 调用就会触发该错误。

## 当前配置状态

本 worktree 的 `opc-group/.env.local` 当前已配置以下变量名：

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_JWT_SECRET`

主工作区 `/Users/louloulin/Documents/opcgroup/opc-group/.env.local` 也配置了同一组变量。两边 `supabase/.temp/project-ref` 均指向 `yyllpcnzpxzhbhrconvm`。

## 容易混淆的两套 Supabase 配置

### 1. Next.js 远程托管 Supabase 配置

应用实际运行依赖 `opc-group/.env.local` 中的远程项目变量。Next.js 本地启动时应从 `opc-group/` 目录运行，例如：

```bash
cd /Users/louloulin/.codex/worktrees/7a96/opcgroup/opc-group
pnpm dev
```

这条路径会读取当前目录下的 `.env.local`。

### 2. Supabase CLI 本地容器配置

`opc-group/supabase/config.toml` 是 `supabase start` / `db reset` 使用的本地 Docker Supabase 配置。它定义了本地端口：

- API：`54321`
- DB：`54322`
- Studio：`54323`
- Inbucket：`54324`

当前 Docker daemon 未正常可用，`docker info` 返回失败；因此即使 `supabase/config.toml` 存在，本地 Supabase 容器也无法启动。这不会影响连接远程托管 Supabase，但会阻塞 `supabase start`、本地 Postgres、Studio 和 CLI 本地调试。

另外，`supabase/config.toml` 里的 Auth `site_url` 仍是 `http://127.0.0.1:3000`，而项目文档约定本地 Next.js 端口是 `3010`。如果后续真的启用本地 Supabase Auth 容器，建议将 CLI 本地 Auth 回调配置与 `3010` 对齐；如果只连接远程托管 Supabase，则该项不参与当前错误链路。

## 最小修复方式

对每个新的 git worktree，复制或重新创建运行时环境文件：

```bash
cp /Users/louloulin/Documents/opcgroup/opc-group/.env.local \
  /Users/louloulin/.codex/worktrees/7a96/opcgroup/opc-group/.env.local
```

然后从 `opc-group/` 目录启动 Next.js，避免在 repo 父目录启动导致 `.env.local` 读取路径不一致。

## 不建议提交的内容

- 不提交 `opc-group/.env.local`：包含 Supabase anon / service role / JWT secret 等运行时密钥；
- 不提交 `supabase/.temp/`：本地 CLI 链接状态与版本缓存；
- 不提交 Docker、Gradle、APK、Next.js 输出物：这些都已经被 `.gitignore` 规则覆盖。

