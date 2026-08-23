# OPC Group · Deployment Guide

> 生产部署全流程：Vercel、Supabase、Capacitor 移动端。

## 1. 环境总览

```
                    ┌─────────────────────┐
                    │  Vercel (Production) │
                    │  opc-group.vercel   │
                    └──────────┬──────────┘
                               │
            ┌──────────────────┴──────────────────┐
            ▼                                     ▼
   ┌─────────────────┐                   ┌─────────────────┐
   │  Supabase Cloud │                   │ Cron Worker     │
   │  Managed (PG)   │                   │ (Vercel Cron)   │
   └─────────────────┘                   └─────────────────┘
```

## 2. Vercel 部署

### 2.1 首次关联

```bash
# 安装 Vercel CLI
npm i -g vercel

# 登录（Clash 代理要开）
HTTPS_PROXY=http://127.0.0.1:4780 HTTP_PROXY=http://127.0.0.1:4780 \
  vercel login

# 关联已有项目（项目 ID 在 Vercel 控制台）
HTTPS_PROXY=http://127.0.0.1:4780 HTTP_PROXY=http://127.0.0.1:4780 \
  vercel link --token <VERCEL_TOKEN>
```

### 2.2 环境变量

Vercel 控制台 → Project → Settings → Environment Variables，添加（同时勾选 Production / Preview / Development）：

| 变量 | 必填 | 用途 |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ | 浏览器可见的 Supabase URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✅ | anon public key |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | 服务端 service_role key（绝不放 NEXT_PUBLIC_） |
| `SUPABASE_JWT_SECRET` | ✅ | 校验 anon JWT |
| `CRON_SECRET` | ✅ | 保护 `/api/cron/*` |
| `MASTRA_DEFAULT_MODEL` | ❌ | 默认 LLM 模型 id |
| `OPENAI_API_KEY` / `DEEPSEEK_API_KEY` | ❌ | LLM provider 凭据 |

### 2.3 部署命令

```bash
# Preview（推荐先看）
HTTPS_PROXY=http://127.0.0.1:4780 HTTP_PROXY=http://127.0.0.1:4780 \
  vercel deploy --token <VERCEL_TOKEN> --yes

# Production
HTTPS_PROXY=http://127.0.0.1:4780 HTTP_PROXY=http://127.0.0.1:4780 \
  vercel deploy --token <VERCEL_TOKEN> --prod --yes
```

推荐封装为 `scripts/publish.sh`：

```bash
bash scripts/publish.sh --no-dry-run    # 真发布
bash scripts/publish.sh                 # dry-run（默认）
```

### 2.4 部署后验证

1. <https://opc-group.vercel.app> 应打开
2. `/sitemap.xml` 应返回 200
3. 进 `/admin/login`，用 `pnpm admin:create` 创建的管理员登入
4. 触发一次 `pnpm agent:run` 看 agent_runs 是否写入

## 3. Supabase 生产配置

### 3.1 关联远端

```bash
supabase login
supabase link --project-ref <your-ref>
```

### 3.2 推送迁移

```bash
supabase db push                 # 应用本地未推送的迁移
```

### 3.3 推送 seed（仅首次）

```bash
psql "$DATABASE_URL" < supabase/seed.sql
```

### 3.4 验证

```sql
-- 在 Studio SQL Editor
select count(*) from communities;        -- > 100
select count(*) from products;           -- > 50
-- 跑一遍 record_search / like_product RPC
```

### 3.5 RLS 与匿名策略

生产环境必须保留：

```sql
-- 已在 20260624000004_grant_select_to_anon.sql
grant select on communities, products, news, radar_issues, ...
to anon;
```

公共写路径仅通过 `SECURITY DEFINER` RPC，禁止直接 grant insert/update。

## 4. Cron / 定时任务

### 4.1 Vercel Cron

`vercel.json`：

```json
{
  "crons": [
    { "path": "/api/cron/sync", "schedule": "0 */6 * * *" }
  ]
}
```

请求需带：

```
Authorization: Bearer $CRON_SECRET
```

### 4.2 外部 Scheduler

也可在 [cron-job.org](https://cron-job.org) 配：

```
GET https://opc-group.vercel.app/api/cron/sync
Header: Authorization: Bearer <CRON_SECRET>
```

## 5. Capacitor 移动端

### 5.1 Android

```bash
pnpm build                    # 出 out/
bash scripts/build-app.sh     # cap sync 到 android/

cd android
./gradlew assembleRelease     # → app/build/outputs/apk/release/
```

签名：

```bash
# android/app/build.gradle 配 signingConfigs.release
./gradlew bundleRelease       # → AAB for Play
```

### 5.2 iOS

```bash
pnpm build
bash scripts/build-app.sh

cd ios/App
xcodebuild -workspace App.xcworkspace -scheme App \
  -configuration Release -archivePath build/App.xcarchive
```

Archive 后用 Xcode Organizer 上传到 App Store Connect。

### 5.3 HarmonyOS

```bash
pnpm build
bash scripts/build-app.sh

# 用 DevEco Studio 打开 harmonyos/，签名后 build HAP
```

> HarmonyOS 当前为脚手架阶段，v0.3 才会有签名 + 真机调试。

## 6. 监控

| 监控 | 工具 |
| --- | --- |
| 运行时错误 | Vercel Runtime Logs |
| 数据库 | Supabase Logs / Studio |
| Agent 工作流 | `agent_runs` 表 + Admin Console |
| 性能 | Vercel Analytics |
| Uptime | 自行接入（推荐 Better Stack / UptimeRobot） |

## 7. 回滚

### 7.1 Vercel

```bash
vercel rollback --token <VERCEL_TOKEN>
```

或在控制台 Deployments → Promote Previous。

### 7.2 Supabase

迁移如果坏：

```bash
# 在 Studio SQL Editor 反向迁移
# 或：本地 reset + 选择性 replay
supabase db reset --linked
```

## 8. 灾备

- **DB dump**：`pg_dump` 每日 cron → S3 / R2
- **回放**：`supabase db push` + `psql < seed.sql`
- **Env 备份**：`.env.local` 入 1Password / Bitwarden；不在 git

## 9. SLA 与容量

| 资源 | 当前 |
| --- | --- |
| Vercel plan | Pro |
| Supabase plan | Free → Pro 按需升级 |
| DB size | < 1GB（600 万行内无需升级） |
| Edge functions | 100GB-hours / 月 |
| Cron 触发 | 100 次 / 天 |

升级触发：DB > 5GB 或 P95 latency > 1s。

## 10. 上线 Checklist

- [ ] 所有 env 变量已配置
- [ ] `pnpm db:smoke` 在生产 DB 通过
- [ ] `vercel.json` cron 已配
- [ ] 域名 DNS 指向 Vercel
- [ ] Open Graph image 已就位
- [ ] Sitemap 提交到 Google Search Console
- [ ] 至少一个 Admin 账号
- [ ] 监控告警已配
