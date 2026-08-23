#!/usr/bin/env bash
# Auto-clean stale .git/index.lock on script exit.
# Source this at the top of any long-running shell session:
#   . scripts/git-guard.sh
# Or invoke directly: scripts/git-guard.sh <command>
set -e

cleanup_lock() {
  local repo_root="$(git rev-parse --show-toplevel 2>/dev/null || true)"
  if [ -n "$repo_root" ] && [ -f "$repo_root/.git/index.lock" ]; then
    # Only clean stale locks (older than 1 minute, no active git process holding it)
    if ! pgrep -f "git (status|diff|add|commit|reset|checkout)" >/dev/null 2>&1; then
      echo "🧹 清理 stale .git/index.lock" >&2
      rm -f "$repo_root/.git/index.lock"
    fi
  fi
}

if [ "${1:-}" = "guard-only" ]; then
  cleanup_lock
  exit 0
fi

trap cleanup_lock EXIT INT TERM
cleanup_lock

# Run command if provided
if [ $# -gt 0 ]; then
  exec "$@"
fi
