#!/usr/bin/env bash
# build-app.sh — Build Capacitor static export for Android/iOS/鸿蒙.
#
# Pipeline:
# 1. sed force-dynamic → force-static (79 files)
# 2. python inject generateStaticParams() placeholder into dynamic-segment routes
#    (script: scripts/build-app-inject.py)
# 3. mv src/app/api out of scope
# 4. NEXT_PUBLIC_APP_PLATFORM=capacitor npx next build
# 5. cleanup on EXIT (restore files)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

INJECT_SCRIPT="$(dirname "$0")/build-app-inject.py"
CLEANUP_SCRIPT="$(dirname "$0")/build-app-cleanup.py"

# 1. Patch force-dynamic → force-static
grep -rlE 'export const dynamic.*force-dynamic' src/app/ > /tmp/build-app-files.txt 2>/dev/null || true
PATCH_COUNT=$(wc -l < /tmp/build-app-files.txt | tr -d ' ')
echo "[build-app] Found ${PATCH_COUNT} files with force-dynamic"
if [ -s /tmp/build-app-files.txt ]; then
  while IFS= read -r f; do
    [ -f "$f" ] && sed -i '' 's/force-dynamic/force-static/g' "$f"
  done < /tmp/build-app-files.txt
fi

# 2. Inject generateStaticParams placeholders
echo "[build-app] Injecting generateStaticParams placeholders..."
python3 "$INJECT_SCRIPT"

# 2b. Stub server-actions.ts (Server Actions incompatible with output:export)
echo "[build-app] Stubbing server-actions.ts..."
python3 "$ROOT/scripts/build-app-actions-stub.py"

# 3. Move API routes OUT of src/app/
if [ -d src/app/api ]; then
  echo "[build-app] Moving src/app/api → /tmp/opc-api-backup..."
  mv src/app/api /tmp/opc-api-backup
  API_MOVED=1
else
  API_MOVED=0
fi

cleanup() {
  if [ "${API_MOVED:-0}" = "1" ] && [ -d /tmp/opc-api-backup ]; then
    mv /tmp/opc-api-backup src/app/api
  fi
  # Restore force-dynamic
  if [ -s /tmp/build-app-files.txt ]; then
    while IFS= read -r f; do
      [ -f "$f" ] && sed -i '' 's/force-static/force-dynamic/g' "$f"
    done < /tmp/build-app-files.txt
  fi
  # Restore server-actions.ts from backup
  if [ -f /tmp/server-actions-backup.ts ]; then
    cp /tmp/server-actions-backup.ts src/lib/supabase/server-actions.ts
  fi
  # Remove injected placeholders + dynamic=force-static
  python3 "$CLEANUP_SCRIPT" || true
  # Remove generated segment layouts
  rm -f "src/app/(main)/marketplace/[id]/quote/layout.tsx"
  rm -f "src/app/(main)/community/[id]/layout.tsx"
}
trap cleanup EXIT

# 4. Build
echo "[build-app] Building with NEXT_PUBLIC_APP_PLATFORM=capacitor..."
# Android app shares the same Vercel backend as Web — default points at opc.lumosai.cc.
# Override with NEXT_PUBLIC_API_BASE_URL env (e.g. for staging) before running build:app.
NEXT_PUBLIC_APP_PLATFORM=capacitor \
  ${NEXT_PUBLIC_API_BASE_URL:+NEXT_PUBLIC_API_BASE_URL="$NEXT_PUBLIC_API_BASE_URL"} \
  npx next build

# Success — restore
trap - EXIT
cleanup

echo "[build-app] Running cap sync..."
npx cap sync || echo "[build-app] cap sync skipped (no platforms yet)"

echo "[build-app] Done. Output: out/"
[ -f out/index.html ] && echo "[build-app] ✓ out/index.html exists" || { echo "[build-app] ✗ out/index.html missing"; exit 1; }
