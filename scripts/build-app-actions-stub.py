"""Build-time stub for server-actions.ts — removes 'use server' directive
so Next.js static export doesn't choke. Functions become safe no-ops in app mode."""
import os
import shutil

TARGET = "src/lib/supabase/server-actions.ts"
BACKUP = "/tmp/server-actions-backup.ts"

# Backup original (only first time per session)
if not os.path.exists(BACKUP):
    if os.path.exists(TARGET):
        shutil.copy(TARGET, BACKUP)

# Read original
with open(BACKUP) as f:
    content = f.read()

# Replace "use server" with regular comments; convert all exported async functions
# to return safe no-ops.
STUB = '''// Capacitor app build: server-actions stub
// Real server actions aren't supported with "output: export".
// View-tracking actions become no-ops; form/like actions return a graceful
// "Web-only" error so the UI can show a message instead of crashing.

import type { ActionResult } from "@/lib/supabase/server-actions-types";

export type { ActionResult, RegistrationInput } from "@/lib/supabase/server-actions-types";

const _WEB_ONLY: ActionResult<never> = {
  ok: false,
  error: "请在 Web 端完成此操作（App 端暂不支持）",
};

export async function submitRegistrationAction(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _input?: unknown,
): Promise<ActionResult<{ id: string }>> {
  return _WEB_ONLY;
}

export async function likeProductAction(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _input?: unknown,
): Promise<ActionResult<{ likes: number }>> {
  return _WEB_ONLY;
}

export async function recordCommunityView(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _communityId?: unknown,
): Promise<void> {
  // no-op analytics
}

export async function recordNewsView(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _newsId?: unknown,
): Promise<void> {
  // no-op analytics
}

export async function recordRadarView(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _issueId?: unknown,
): Promise<void> {
  // no-op analytics
}

export async function recordSearch(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _input?: unknown,
): Promise<void> {
  // no-op analytics
}
'''

with open(TARGET, "w") as f:
    f.write(STUB)
print(f"  STUBBED: {TARGET}")
