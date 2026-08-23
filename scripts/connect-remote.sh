#!/usr/bin/env bash
set -euo pipefail

PROJECT_REF="yyllpcnzpxzhbhrconvm"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if ! command -v supabase >/dev/null 2>&1; then
  echo "[!] 未找到 supabase CLI，请先安装 supabase" >&2
  exit 1
fi

if [[ ! -f .env.prod ]]; then
  echo "[!] 缺少 .env.prod，请先按 docs/REMOTE_SUPABASE.md 填好" >&2
  exit 1
fi

if [[ -z "${SUPABASE_DB_PASSWORD:-}" ]]; then
  echo "[!] 未设置 SUPABASE_DB_PASSWORD，可 export SUPABASE_DB_PASSWORD=... 后再跑" >&2
  exit 1
fi

set -a
. ./.env.prod
set +a

if [[ -z "${NEXT_PUBLIC_SUPABASE_URL:-}" || -z "${SUPABASE_SERVICE_ROLE_KEY:-}" ]]; then
  echo "[!] .env.prod 中缺少 NEXT_PUBLIC_SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY" >&2
  exit 1
fi

if [[ -z "${NEXT_PUBLIC_SUPABASE_ANON_KEY:-}" && -z "${NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:-}" ]]; then
  echo "[!] .env.prod 中至少要有 NEXT_PUBLIC_SUPABASE_ANON_KEY 或 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY" >&2
  exit 1
fi

echo "==> supabase link --project-ref ${PROJECT_REF}"
supabase link --project-ref "${PROJECT_REF}" -p "${SUPABASE_DB_PASSWORD}"

echo "==> 远程生成 TypeScript 类型 (REMOTE=1 pnpm db:types)"
REMOTE=1 pnpm db:types

echo "==> 冒烟测试 (pnpm db:smoke，自动加载 .env.prod)"
pnpm db:smoke

echo "OK 远程 Supabase 接入完成。"
echo "   如需种子数据，建议在 Supabase Studio -> SQL Editor 执行 supabase/seed.sql"
echo "   不要运行 supabase db reset --linked。"
