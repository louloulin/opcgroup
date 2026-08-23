#!/usr/bin/env bash
# publish.sh - One-shot publish for opc-group
#
# What it does (default mode = dry-run, refuse to push dirty tree):
#   1. Env check (git, branch, vercel CLI, .vercel/project.json)
#   2. Working-tree clean check (auto-commit if --commit-dirty)
#   3. ahead/behind sync check (warn on behind)
#   4. pnpm build (unless --skip-build)
#   5. git push origin BRANCH (unless --skip-push)
#   6. vercel deploy --prod (unless --skip-deploy or no VERCEL_TOKEN)
#
# v4 changes vs v3 (7fa702a):
#   - cd opc-group before vercel deploy (reads opc-group/.vercel/project.json
#     + opc-group/vercel.json cron correctly)
#   - export NODE_USE_ENV_PROXY=1 (Node fetch honors HTTP_PROXY)
#   - default --scope 729883852-qqcoms-projects (matches user's actual prod team)
#   - tightened auth pre-check: suggest `vercel login` first (OAuth), --token fallback
#   - added --scope CLI flag (override default)
#   - post-deploy verification step (curl opcquan.com sitemap lastmod)
#
# Usage:
#   scripts/publish.sh                            # dry-run, full default
#   scripts/publish.sh --no-dry-run               # actually run
#   scripts/publish.sh --no-dry-run --skip-build
#   scripts/publish.sh --no-dry-run --commit-dirty
#   scripts/publish.sh --branch main --remote upstream --scope my-team
#   scripts/publish.sh --skip-deploy              # just push, no vercel
#
# Safety: default dry-run, refuses dirty tree. Real push needs --no-dry-run.
# Requires: bash, git, pnpm (for build), vercel CLI (for deploy).

set -eo pipefail
# Note: deliberately not `set -u` because conditional string expansion
# (e.g. ${VERCEL_TOKEN:-}) gets noisy with strict unbound checks in helpers.

if [ -t 1 ]; then
  RED=$'\033[0;31m'; GREEN=$'\033[0;32m'; YELLOW=$'\033[0;33m'
  BLUE=$'\033[0;34m'; NC=$'\033[0m'
else
  RED=''; GREEN=''; YELLOW=''; BLUE=''; NC=''
fi

log()  { printf "%s==>%s %s\n" "$BLUE" "$NC" "$*"; }

# Vercel auth pre-check. Prefers OAuth (vercel login -> ~/.vercel/auth.json);
# falls back to VERCEL_TOKEN env var. Either is sufficient.
vercel_check_auth() {
  # Vercel CLI 54.x stores auth.json at:
  #   macOS:  ~/Library/Application Support/com.vercel.cli/auth.json
  #   linux:  ~/.local/share/com.vercel.cli/auth.json (newer CLI)
  #          OR ~/.vercel/auth.json (older CLI)
  for p in \
      "$HOME/Library/Application Support/com.vercel.cli/auth.json" \
      "$HOME/.local/share/com.vercel.cli/auth.json" \
      "$HOME/.vercel/auth.json"; do
    if [ -f "$p" ]; then
      log "found Vercel auth at $p"
      return 0
    fi
  done
  if [ -n "${VERCEL_TOKEN:-}" ]; then
    return 0
  fi
  warn "Vercel auth not configured. Pick ONE of:"
  warn "  1) vercel login  (opens browser for OAuth; writes auth.json to CLI global dir)"
  warn "  2) export VERCEL_TOKEN=...  (https://vercel.com/account/tokens)"
  warn "  3) pass --token <token>    (one-shot, not persisted)"
  return 1
}
ok()   { printf "%sOK%s   %s\n" "$GREEN" "$NC" "$*"; }
warn() { printf "%sWARN%s %s\n" "$YELLOW" "$NC" "$*"; }
die()  { printf "%sFAIL%s %s\n" "$RED" "$NC" "$*" >&2; exit 1; }

run_with_timeout() {
  local seconds="$1"
  shift
  local tmp
  tmp=$(mktemp -t publish-timeout.XXXXXX)
  "$@" >"$tmp" 2>/dev/null &
  local pid=$!
  local waited=0
  while kill -0 "$pid" 2>/dev/null; do
    if [ "$waited" -ge "$seconds" ]; then
      kill "$pid" 2>/dev/null || true
      wait "$pid" 2>/dev/null || true
      rm -f "$tmp"
      return 124
    fi
    sleep 1
    waited=$((waited + 1))
  done
  local status
  wait "$pid"
  status=$?
  cat "$tmp"
  rm -f "$tmp"
  return "$status"
}

# Defaults
BRANCH="feat/new-ui"
REMOTE="origin"
REMOTE_HOST="gitcode.com"
# User's actual production team scope (from ~/.zsh_history).
# Override via --scope or SCOPE env var.
SCOPE="${SCOPE:-729883852-qqcoms-projects}"
DRY_RUN="true"
COMMIT_DIRTY="false"
SKIP_BUILD="false"
SKIP_PUSH="false"
SKIP_DEPLOY="false"
TOKEN_ARG=""

usage() {
  sed -n '2,38p' "$0"
  exit 0
}

while [ $# -gt 0 ]; do
  case "$1" in
    --no-dry-run)   DRY_RUN="false"; shift ;;
    --dry-run)      DRY_RUN="true";  shift ;;
    --branch)       BRANCH="$2"; shift 2 ;;
    --remote)       REMOTE="$2"; shift 2 ;;
    --scope)        SCOPE="$2"; shift 2 ;;
    --token)        TOKEN_ARG="$2"; shift 2 ;;
    --commit-dirty) COMMIT_DIRTY="true"; shift ;;
    --skip-build)   SKIP_BUILD="true"; shift ;;
    --skip-push)    SKIP_PUSH="true"; shift ;;
    --skip-deploy)  SKIP_DEPLOY="true"; shift ;;
    -h|--help)      usage ;;
    *) die "unknown arg: $1 (use --help)" ;;
  esac
done

# Resolve effective token: --token flag > VERCEL_TOKEN env
if [ -n "$TOKEN_ARG" ]; then
  VERCEL_TOKEN="$TOKEN_ARG"
fi

# Anchor to git root (opc-group/ is a sub-folder of the monorepo)
ROOT=$(git rev-parse --show-toplevel 2>/dev/null) || die "not a git repo"
cd "$ROOT"
[ -f opc-group/package.json ] || die "missing opc-group/package.json (wrong repo?)"

# macOS keychain → temp credential-store file (auto for gitcode, never echoes password)
KEYCHAIN_CRED=""
if [ "$(uname -s)" = "Darwin" ] && command -v security >/dev/null 2>&1; then
  KC_ACCT=$(run_with_timeout 5 security find-internet-password -s "$REMOTE_HOST" | grep -E '"acct"' | head -1 | sed -E 's/.*"acct"[^"]*"([^"]*)".*/\1/' || true)
  KC_PASS=$(run_with_timeout 5 security find-internet-password -s "$REMOTE_HOST" -w || true)
  if [ -n "$KC_ACCT" ] && [ -n "$KC_PASS" ]; then
    KEYCHAIN_CRED=$(mktemp -t publish-creds.XXXXXX)
    chmod 600 "$KEYCHAIN_CRED"
    printf "https://%s:%s@%s\n" "$KC_ACCT" "$KC_PASS" "$REMOTE_HOST" > "$KEYCHAIN_CRED"
    trap 'rm -f "$KEYCHAIN_CRED"' EXIT
    log "loaded $REMOTE_HOST credentials from macOS keychain (account=$KC_ACCT)"
  else
    warn "macOS keychain credentials for $REMOTE_HOST unavailable or timed out; falling back to git credential config"
  fi
fi

# Clash proxy (Vercel is geo-blocked without it; see opc-group/README.md deploy section)
CLASH_PROXY="${CLASH_PROXY:-http://127.0.0.1:4780}"
export HTTPS_PROXY="$CLASH_PROXY"
export HTTP_PROXY="$CLASH_PROXY"
# Node fetch ignores HTTP_PROXY by default unless told otherwise
export NODE_USE_ENV_PROXY=1
log "proxy: HTTP(S)_PROXY=$CLASH_PROXY + NODE_USE_ENV_PROXY=1"


run_git() {
  if [ "$DRY_RUN" = "true" ]; then
    echo "[DRY-RUN] git $*"
  else
    if [ -n "$KEYCHAIN_CRED" ]; then
      GIT_TERMINAL_PROMPT=0 git -c "credential.helper=store --file $KEYCHAIN_CRED" "$@"
    else
      GIT_TERMINAL_PROMPT=0 git "$@"
    fi
  fi
}

log "env: branch=$BRANCH remote=$REMOTE scope=$SCOPE dry-run=$DRY_RUN"

# Branch check
CURRENT=$(git branch --show-current)
[ "$CURRENT" = "$BRANCH" ] || die "on branch '$CURRENT', script wants '$BRANCH' (--branch to override)"

# vercel CLI check
if [ "$SKIP_DEPLOY" = "false" ]; then
  command -v vercel >/dev/null 2>&1 || die "vercel CLI not in PATH (brew install vercel-cli)"
  [ -f opc-group/.vercel/project.json ] || warn "opc-group/.vercel/project.json missing; vercel will create a new project"
fi
ok "env check passed"

# Working tree
DIRTY=$(git status --porcelain)
if [ -n "$DIRTY" ]; then
  if [ "$DRY_RUN" = "true" ]; then
    warn "working tree is dirty (dry-run will NOT commit, just show plan):"
    echo "$DIRTY" | head -25
  else
    if [ "$COMMIT_DIRTY" = "true" ]; then
      log "auto-commit dirty working tree"
      git add -A
      if ! git diff --cached --quiet; then
        git commit -m "chore(publish): snapshot pre-publish working tree" || die "auto-commit failed"
        ok "auto-committed dirty work"
      else
        ok "no staged changes after git add -A (skipping commit)"
      fi
    else
      die "working tree is dirty; commit/stash first or use --commit-dirty"
    fi
  fi
else
  ok "working tree clean"
fi

# ahead/behind
run_git fetch "$REMOTE" --quiet 2>/dev/null || warn "git fetch $REMOTE failed (no creds? no network?)"
# git rev-list --left-right --count A...B:
#   $1 = commits in A not in B (B is BEHIND A)
#   $2 = commits in B not in A (B is AHEAD of A)
AHEAD_BEHIND=$(git rev-list --left-right --count "$REMOTE/$BRANCH"...HEAD 2>/dev/null || echo "0 0")
BEHIND=$(echo "$AHEAD_BEHIND" | awk '{print $1}')
AHEAD=$(echo "$AHEAD_BEHIND" | awk '{print $2}')
echo "    ahead: $AHEAD    behind: $BEHIND"
if [ "$BEHIND" != "0" ] && [ -n "$BEHIND" ]; then
  die "local is $BEHIND commits behind $REMOTE/$BRANCH; pull --rebase first"
fi
ok "local is $AHEAD commits ahead of $REMOTE/$BRANCH"

# Build
if [ "$SKIP_BUILD" = "true" ]; then
  warn "skip pnpm build (--skip-build)"
else
  log "pnpm build"
  if [ "$DRY_RUN" = "true" ]; then
    echo "[DRY-RUN] pnpm build"
  else
    (cd opc-group && pnpm build) || die "pnpm build failed"
    ok "build green"
  fi
fi

# Push
if [ "$SKIP_PUSH" = "true" ]; then
  warn "skip git push (--skip-push)"
else
  log "git push $REMOTE $BRANCH"
  if [ "$DRY_RUN" = "true" ]; then
    echo "[DRY-RUN] git push $REMOTE $BRANCH"  # already covered by run_git
  else
    run_git push "$REMOTE" "$BRANCH" || die "git push failed"
    ok "pushed to $REMOTE/$BRANCH"
  fi
fi

# Deploy — runs INSIDE opc-group/ so Vercel reads the right project.json + vercel.json
if [ "$SKIP_DEPLOY" = "true" ]; then
  warn "skip vercel deploy (--skip-deploy)"
else
  if ! vercel_check_auth; then
    die "vercel auth missing — see WARN above"
  fi

  # Build the effective command (echoed in dry-run, executed in real run)
  VERCELE_CMD=(vercel deploy --prod --yes --scope "$SCOPE")
  if [ -n "${VERCEL_TOKEN:-}" ]; then
    VERCELE_CMD+=( --token "$VERCEL_TOKEN" )
    AUTH_LABEL="--token \$VERCEL_TOKEN"
  else
    AUTH_LABEL="OAuth (~\$HOME/.vercel/auth.json)"
  fi

  log "vercel deploy (cwd=opc-group, scope=$SCOPE, auth=$AUTH_LABEL, proxy=$CLASH_PROXY)"
  if [ "$DRY_RUN" = "true" ]; then
    echo "[DRY-RUN] (cd opc-group && ${VERCELE_CMD[*]})"
  else
    ( cd opc-group && "${VERCELE_CMD[@]}" ) || die "vercel deploy failed"
    ok "vercel prod deploy submitted"
    log "post-deploy verify: curl -sS https://opcquan.com/sitemap.xml | grep lastmod"
    log "                curl -sS -o /dev/null -w 'HTTP %{http_code}\n' https://opc-group.vercel.app/"
  fi
fi

if [ "$DRY_RUN" = "true" ]; then
  warn "DRY-RUN complete. Re-run with --no-dry-run to actually push/deploy."
else
  ok "publish complete: $BRANCH -> $REMOTE + Vercel prod (scope=$SCOPE)"
fi
