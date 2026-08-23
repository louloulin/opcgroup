# OPC Group · Troubleshooting

> 常见问题与决策树。先看这里再开 Issue。

## 1. 启动失败

### 1.1 `pnpm dev` 起不来

```
Error: listen EADDRINUSE :::3010
```

→ 端口占用：

```bash
lsof -ti :3010 | xargs kill -9
pnpm dev
```

### 1.2 `Cannot find module '@/lib/...'`

→ TypeScript 路径未生效：

```bash
rm -rf .next
pnpm tsc --noEmit    # 看真错误
pnpm dev
```

### 1.3 磁盘 100% 满

```bash
rm -rf .next
rm -rf node_modules/.cache
# admin-*.png / .codegraph/ 已 gitignore，可手动删
df -h
```

### 1.4 `.env.local` 缺失

```bash
supabase start        # 自动写 .env.local（推荐）
# 或
cat > .env.local <<'EOF'
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_JWT_SECRET=
EOF
```

空值即触发静态数据回退，build 仍可通过。

## 2. 数据库

### 2.1 `pnpm db:start` 卡住

检查 Docker：

```bash
docker info                # 确认 Docker 在跑
docker ps                  # 应该能看到 supabase 容器
```

如果端口冲突：

```bash
# supabase/config.toml 改 ports 节
[api]
port = 54331
```

### 2.2 migration apply 失败

```
ERROR: relation "communities" already exists
```

→ 部分迁移被应用过。两种解法：

1. **彻底 reset**（丢数据）：

   ```bash
   pnpm db:reset
   ```

2. **手动跳过**：在 SQL Editor 标记已应用的迁移为已应用。

### 2.3 `pnpm db:types` 找不到表

```bash
supabase status        # 看 DB 是否在跑
# 如果已停
pnpm db:start
pnpm db:reset
pnpm db:types
```

### 2.4 RPC 报 `permission denied for function`

→ 通常是 anon role 没被 grant execute。

```sql
-- 已在 20260624000004_grant_select_to_anon.sql
-- 写操作应通过 SECURITY DEFINER，不应被直接 grant
-- 报这个错时看 [src/lib/supabase/data-service.ts] 调的是不是 service role
```

## 3. Mastra / AI

### 3.1 `pnpm agent:run` 没反应

```bash
# 看日志
tsx scripts/agent-run.ts --verbose

# 常见原因：default model 未启用
tsx scripts/enable-default-model.ts
```

### 3.2 LLM 报 401 / 429

- **401**：API key 失效或模型名拼错
- **429**：触发 provider 限流；降低并发或在 `src/lib/agent/limits.ts` 调小

### 3.3 Discovery 抓不到内容

```bash
tsx scripts/check-opcquan-sources.ts   # 看 source 是否 enabled
tsx scripts/cleanup-broken-sources.ts  # 清理坏源
```

Selector 自学习结果：

```sql
select * from learned_selectors order by last_used desc limit 20;
```

## 4. Capacitor 移动端

### 4.1 `pnpm build:app` 失败

```bash
pnpm build                      # 必须先 build
bash scripts/build-app.sh       # cap sync
cd android
./gradlew clean
./gradlew assembleDebug
```

### 4.2 Android `SDK location not found`

```bash
echo "sdk.dir=/Users/you/Library/Android/sdk" > android/local.properties
```

### 4.3 iOS "No code signing identities"

Xcode → Preferences → Accounts → 登录 Apple ID → Manage Certificates → 申请 iOS Development。

### 4.4 HarmonyOS 缺 hvigor

```bash
npm i -g @ohos/hvigor-ohos-plugin
```

## 5. 部署 / Vercel

### 5.1 `vercel deploy` 卡在 "Building"

→ 通常是网络。强制走代理：

```bash
HTTPS_PROXY=http://127.0.0.1:4780 HTTP_PROXY=http://127.0.0.1:4780 \
  vercel deploy --token <TOKEN> --yes
```

### 5.2 部署后页面 500

1. Vercel → Logs → 看 runtime error
2. 确认所有 env 变量都设了
3. 看是否触发了 Supabase 连接错误（多半是 service role key 错了）

### 5.3 `pnpm build` 在本地过但 Vercel 失败

→ 多半是 env 缺失或 Next.js cache 不同步。

```bash
# 清缓存重试
rm -rf .next
pnpm build
```

## 6. CI / 类型错误

### 6.1 178 个 TSC 错误暴增

多数是 `agent-full-closure` 时期遗留。处理方式：

- **聚焦你改动的文件**：`pnpm tsc --noEmit 2>&1 | grep src/your-file`
- **不要逐个改**：按 category 改

### 6.2 测试偶尔失败

`tests/limits.test.mjs` 偶尔在 macOS CI 抖，是 monkey-patch 在 Worker 边界的问题。本地重试即可。

## 7. 性能

### 7.1 首页 LCP > 3s

- 检查图片是否用 `next/image`
- 看 `src/app/(main)/page.tsx` 是否在客户端组件里 await 大查询

### 7.2 Mastra chat TTFT > 5s

```bash
# 看 provider 是不是热点
tsx scripts/check-models.ts
```

切到更小的模型（如 `deepseek-chat`）临时缓解。

## 8. 数据修复

### 8.1 修复脏数据

```bash
tsx scripts/fix-data-sources.ts
tsx scripts/cleanup-broken-sources.ts
tsx scripts/bulk-approve-pending.ts
```

### 8.2 重新同步全量

```bash
pnpm db:reset       # 警告：丢全部数据
```

## 9. Git / 工作流

### 9.1 `git index.lock` 卡住

```bash
rm -f .git/index.lock    # 注意先确认没有 git 进程在跑
```

### 9.2 误提交了 `admin-*.png`

```bash
git rm --cached admin-*.png
echo "admin-*.png" >> .gitignore
git commit -m "chore: untrack admin screenshots"
```

### 9.3 Vercel token 过期

→ <https://vercel.com/account/tokens> 重生，存到 gitcode keychain：

```bash
vercel login
```

## 10. 仍然解决不了？

- 看 [docs/superpowers/reports/](superpowers/reports/) 是否有类似报告
- 看 [GitHub Issues](https://github.com/opcgroup/opc-group/issues) 搜关键词
- 开新 Issue，附：
  - `pnpm tsc --noEmit` 输出（最近 50 行）
  - `node --version` · `pnpm --version`
  - 复现命令
  - 期望 vs 实际
