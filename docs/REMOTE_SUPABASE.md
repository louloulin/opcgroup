# 远程 Supabase 接入

项目目标：接入 `https://yyllpcnzpxzhbhrconvm.supabase.co`

## 文件分工

- `.env.local`：本地开发
- `.env.prod`：云端 Supabase

## 需要从 Dashboard 取的值

1. Project URL
2. anon public key / publishable key
3. service_role key

## .env.prod

把 `opc-group/.env.prod` 改成：

```env
NEXT_PUBLIC_SUPABASE_URL=https://yyllpcnzpxzhbhrconvm.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=你的 anon key 或 publishable key
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=你的 publishable key
SUPABASE_SERVICE_ROLE_KEY=你的 service_role key
SUPABASE_JWT_SECRET=你的 jwt secret
```

## 接入命令

```bash
cd /Users/louloulin/Documents/opcgroup/opc-group
bash scripts/connect-remote.sh
```

脚本会做这几步：

- `supabase link --project-ref yyllpcnzpxzhbhrconvm`
- `supabase db push`
- `pnpm db:types`
- `pnpm db:smoke`

## 灌种子数据

推荐在 Supabase Studio 的 SQL Editor 里执行 `supabase/seed.sql`。

不要用 `supabase db reset --linked`，它会清空远端数据。

## Vercel

部署时把这三个环境变量也放到 Vercel：

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
