# opc-group Agent Instructions

> **Single source of truth for any agent (Codex / Claude / Cursor / etc.) working on opc-group.**
> Read this file first. Everything you need for development, deploy, and verification is here.

---

## 0. Project Quick Facts

| | |
|---|---|
| **Repo** | `gitcode.com/lumosaigroup/opcgroup.git` |
| **Active branch** | `feat/new-ui` |
| **Project root** | `opc-group/` (this folder is the Next.js app; repo root is the parent) |
| **Stack** | Next.js 16.2.9 + React 19 + TypeScript + Tailwind v4 + shadcn/ui + Supabase (Postgres + Auth + RLS + RPC) |
| **AI / Agent layer** | Mastra (`@mastra/core ^1.45`, `@mastra/ai-sdk ^1.4.5`) |
| **Build** | `pnpm@11.5.1`, lockfile `pnpm-lock.yaml` (918 packages) |
| **Local dev port** | `3010` |
| **DB** | Supabase managed: `yyllpcnzpxzhbhrconvm.supabase.co` (managed via `opc-group/.env.local`) |
| **Deploy target** | Vercel production (see §3 below) |

### Branch strategy (working convention)
- Default branch on `origin`: **`feat/new-ui`** (NOT `master`/`main` — neither exists in this repo)
- New work: `git checkout -b feature/YYYYMMDD/<short-slug>` off `feat/new-ui`
- Conventional commits: `feat|fix|chore|docs|refactor(scope): summary`
- Pre-commit gates: `npx tsc --noEmit` + (when applicable) `pnpm build` must both exit 0
- "保持分支不动" pattern: stash session noise (admin-*.png, `.codegraph/`, `supabase/.temp/`) before any push; never commit them to the branch

---

## 1. The ONE-LINE Publish Command

**Every publish — without exception — runs this exact command from the repo root:**

```bash
cd /Users/louloulin/Documents/opcgroup && bash opc-group/scripts/publish.sh --no-dry-run
```

That's it. No ad-hoc `vercel deploy`. No copy-paste of README examples. No `git push && vercel` one-liners. **Always go through `publish.sh`** so the 6 hardening checks (see §2) cannot be skipped.

> **Why one command?** The user has explicitly required this. `publish.sh` is the canonical, tested, hardened publish pipeline. Bypassing it has already burned hours in this repo (see git history: `7fa702a` → `b40c13a` → `af5f7ba` fixed six real bugs).

### Before you run it: required state

| Prereq | Check | If missing |
|---|---|---|
| Clash proxy on `127.0.0.1:4780` | `lsof -i :4780 -P -n \| grep LISTEN` | Start 花禾/Clash (Vercel is geo-blocked in CN without it) |
| Vercel CLI 54.x | `vercel --version` | `brew install vercel-cli` (already installed at `/opt/homebrew/bin/vercel`) |
| `opc-group/.vercel/project.json` exists | `ls opc-group/.vercel/project.json` | Will be created on first `vercel link` |
| gitcode creds in macOS keychain | `security find-internet-password -s gitcode.com` | Add via Keychain Access (publish.sh auto-loads) |
| Vercel OAuth token | `cat ~/Library/Application\ Support/com.vercel.cli/auth.json` | `vercel login` (device flow — see §6) |
| Working tree clean (or noise stashed) | `git status --porcelain` | `git stash -u` session noise; never `--commit-dirty` to `feat/new-ui` |

### After it runs: required verification

```bash
# 1. confirm Vercel deployment is READY in production target
HTTPS_PROXY=http://127.0.0.1:4780 NODE_USE_ENV_PROXY=1 \
  vercel ls opc-group --yes | grep Production

# 2. confirm 7 key routes return HTTP 200
NEW_URL="$(HTTPS_PROXY=http://127.0.0.1:4780 NODE_USE_ENV_PROXY=1 \
  vercel ls opc-group --yes | grep 'Production' | head -1 | awk '{print $5}')"
for p in / /news /plaza /radar /tools /communities /admin /admin/login /admin/agent /admin/review /admin/sources; do
  curl -sS -o /dev/null -w "  ${p}: HTTP %{http_code}\n" \
    --max-time 10 -x http://127.0.0.1:4780 "${NEW_URL}${p}"
done

# 3. confirm sitemap lastmod matches recent deploy time
curl -sS --max-time 10 -x http://127.0.0.1:4780 "${NEW_URL}/sitemap.xml" \
  | grep -oE '<lastmod>[^<]+</lastmod>' | head -3
```

If any of these fail, do **not** claim success. Open a debug session.

---

## 2. What `publish.sh` does (and why each step exists)

The script enforces six invariants that have all been broken in past deploys. Skipping it has caused real incidents.

| # | Step | Why it exists (the bug it prevents) |
|---|---|---|
| 1 | **Env check** (branch + remote + vercel CLI + `.vercel/project.json`) | Prevents deploying from wrong branch / wrong project link |
| 2 | **Working-tree dirty check** (refuse unless `--commit-dirty`) | Prevents 14 admin-*.png and `.codegraph/daemon.pid` from polluting `feat/new-ui` |
| 3 | **ahead/behind sync check** (`git rev-list --count remote...HEAD`) | Prevents force-push divergence; refuses if local is behind |
| 4 | **`pnpm build`** in `opc-group/` | Catches TS / SSR / Tailwind regressions before deploy |
| 5 | **`git push origin <branch>`** with macOS keychain creds | Auto-loads gitcode creds from keychain, never echoes password |
| 6 | **`vercel deploy --prod --yes --scope 729883852-qqcoms-projects`** from `opc-group/` | Correct cwd (reads `opc-group/.vercel/project.json` + `vercel.json` cron); correct scope (team, not personal) |

Default mode is **dry-run** — script prints the exact commands it would run and exits 0 without changing anything. Real push requires `--no-dry-run`. This is intentional: it makes "preview what publish would do" a 1-second operation.

### CLI flags

```bash
publish.sh                                  # dry-run, full default
publish.sh --no-dry-run                     # actually run (THE publish command)
publish.sh --no-dry-run --skip-build        # skip pnpm build (use existing .next/)
publish.sh --no-dry-run --skip-push         # only deploy, don't git push
publish.sh --no-dry-run --skip-deploy       # only git push, don't vercel deploy
publish.sh --no-dry-run --commit-dirty      # auto-commit noise (rare; usually use stash)
publish.sh --branch main --remote upstream  # override defaults
publish.sh --scope my-team                  # override default scope
publish.sh --token $VERCEL_TOKEN            # one-shot token (no persist)
```

---

## 3. Deployment Architecture (READ THIS — common confusion)

opc-group has **two physically separate deployments**. Knowing which is which prevents wasted debugging.

### 3a. Vercel (this repo's `publish.sh` deploys here)

- URL: `https://opc-group-<hash>-<scope>.vercel.app` (the "alias" URL printed after deploy)
- Legacy URL: `https://opc-group.vercel.app` (older alias)
- Scope: `team_5S0BymoYXbAwwmp5R99wsYbp` (team: `729883852-qqcoms-projects`)
- Project ID: `prj_7gjkYAkdxAOZTdUnAYu9IOJIvMRu`
- Trigger: `publish.sh --no-dry-run` from repo root
- Server: `Vercel` (header) — Turbopack-style chunks (e.g. `/_next/static/chunks/09o6w4vchm9pn.js`)
- Use for: previews, canaries, smoke tests, the canonical "is the build healthy" check

### 3b. Production VPS at `opcquan.com` (NOT covered by `publish.sh`)

- URL: `https://opcquan.com` (custom domain → user's own VPS)
- IP: `124.221.187.63`
- Server: `nginx/1.24.0 (Ubuntu)` — **NOT Vercel**
- Build style: Webpack-style chunks (e.g. `/_next/static/chunks/main-app-8401eaad3b59a459.js`)
- Deploy mechanism: **NOT in this repo.** No Dockerfile, docker-compose, pm2 config, or systemd unit exists in `opc-group/`.
- Trigger: separately maintained by user (likely ssh + git pull + pnpm build + restart, or a cron on the VPS)

**If user asks "deploy to production" without specifying which**, clarify:

- "Deploy via publish.sh?" → goes to §3a (Vercel alias URL)
- "Update opcquan.com?" → out of scope of `publish.sh`; tell the user this needs a separate VPS deploy pipeline that does not currently exist in this repo

### Why the routing differs

`opcquan.com/admin/login` may 404 even after a successful `publish.sh` deploy. That's because the VPS hasn't been updated yet — the Vercel deploy only updates `opc-group-*.vercel.app`. **Do not assume Vercel deploy = opcquan.com updated.** Always verify with §1 post-checks against the alias URL, not opcquan.com.

---

## 4. Auth Flow (the #1 source of friction)

### Vercel auth is **NOT** at `~/.vercel/auth.json`

Vercel CLI 54.x uses `xdg-app-paths('com.vercel.cli').dataDirs()`:

| Platform | Auth file location |
|---|---|
| macOS | `~/Library/Application Support/com.vercel.cli/auth.json` |
| Linux | `~/.local/share/com.vercel.cli/auth.json` |
| Legacy | `~/.vercel/auth.json` (only old CLI versions) |

If you grep for `~/.vercel/auth.json` you'll miss the actual file. **Always check the macOS path first** on macOS systems.

### Auth file shape (OAuth refresh token format)

```json
{
  "token": "vca_<base64>",        // short-lived (15 min default)
  "userId": "<uuid>",
  "refreshToken": "vcr_<base64>",  // long-lived (~6 months)
  "expiresAt": 1782476290           // unix seconds
}
```

`publish.sh` checks all three paths. If found → trust it. If not → fail with three options:
1. `vercel login` (recommended — OAuth device flow)
2. `export VERCEL_TOKEN=<dashboard token>` 
3. `publish.sh --token <token>`

### When token is expired / revoked

Vercel returns `{"error":{"code":"forbidden","message":"Not authorized","invalidToken":true}}`. Don't panic — this is normal after weeks of disuse.

**Refresh flow (headless, no browser auto-open needed):**

```bash
HTTPS_PROXY=http://127.0.0.1:4780 NODE_USE_ENV_PROXY=1 \
  vercel login --github --non-interactive
# CLI prints: Visit https://vercel.com/oauth/device?user_code=XXXX-YYYY
# User approves from ANY browser (phone, another computer)
# CLI writes fresh auth.json automatically and exits
```

After approval, verify:

```bash
curl -sS -x http://127.0.0.1:4780 -H "Authorization: Bearer $(cat ~/Library/Application\ Support/com.vercel.cli/auth.json | python3 -c 'import json,sys; print(json.load(sys.stdin)[\"token\"])')" https://api.vercel.com/v2/user
# Should return: {"user":{"id":"b8Uhq...","email":"729883852@qq.com",...}}
```

If you see a `user` object, OAuth is restored. Run `publish.sh --no-dry-run`.

### gitcode credentials (for `git push`)

Stored in macOS keychain (not in `~/.gitconfig`). `publish.sh` auto-loads via `security find-internet-password -s gitcode.com`. If push fails with "could not read Username", the keychain entry is missing or the password has been rotated — re-add via Keychain Access.app.

---

## 5. The `publish.sh` Script (v4.1, full source — DO NOT MODIFY without a new commit)

> Source of truth: `opc-group/scripts/publish.sh` @ commit `af5f7ba`. The script below is embedded so a fresh checkout or a corrupted file can be restored from this AGENTS.md alone.

```bash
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
  KC_ACCT=$(security find-internet-password -s "$REMOTE_HOST" 2>/dev/null | grep -E '"acct"' | head -1 | sed -E 's/.*"acct"[^"]*"([^"]*)".*/\1/')
  KC_PASS=$(security find-internet-password -s "$REMOTE_HOST" -w 2>/dev/null || true)
  if [ -n "$KC_ACCT" ] && [ -n "$KC_PASS" ]; then
    KEYCHAIN_CRED=$(mktemp -t publish-creds.XXXXXX)
    chmod 600 "$KEYCHAIN_CRED"
    printf "https://%s:%s@%s\n" "$KC_ACCT" "$KC_PASS" "$REMOTE_HOST" > "$KEYCHAIN_CRED"
    trap 'rm -f "$KEYCHAIN_CRED"' EXIT
    log "loaded $REMOTE_HOST credentials from macOS keychain (account=$KC_ACCT)"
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
```

---

## 6. Troubleshooting (decision tree)

### "vercel deploy — token is not valid"
→ §4 — run device-flow refresh, don't try `vercel login` interactively in this sandbox.

### "Port already in use" / "working tree is dirty"
→ `git stash -u` session noise (admin-*.png, `.codegraph/daemon.pid`, `supabase/.temp/cli-latest`). Never `--commit-dirty` to `feat/new-ui`.

### "behind origin/feat/new-ui"
→ `git pull --rebase origin feat/new-ui`. The script's ahead/behind check will refuse to push otherwise.

### "pnpm build fails — TS error"
→ Fix the error. Do not `--skip-build` as a workaround; the deploy will be broken.

### "Vercel build hangs at 'Installing dependencies...'"
→ Usually transient. Check `vercel ls opc-group` and the inspect URL. If > 5 min stuck, the deployment can be cancelled via Vercel dashboard or `vercel cancel <deployment-id>`.

### "Production URL works but opcquan.com shows old routes"
→ Expected. See §3. `opcquan.com` is a separate VPS deploy, not covered by `publish.sh`. Don't try to "fix" it via Vercel.

### "Branch protection / hook failure on gitcode push"
→ Read hook output. Usually means commit message format violation (need `feat|fix|chore|...:` prefix) or signing requirement. Fix and re-push.

---

## 7. Things explicitly OUT OF SCOPE for agents

- ❌ Editing `publish.sh` without a new conventional commit (this file is canonical)
- ❌ Committing session noise (`admin-*.png`, `.codegraph/`, `supabase/.temp/`) to `feat/new-ui`
- ❌ Bypassing `publish.sh` to deploy directly via `vercel deploy`
- ❌ Modifying `opc-group/.env.local` or `.env.prod` (these contain production secrets — `REDACTED_SECRET` in logs)
- ❌ Force-push to `origin/feat/new-ui` after a rejected push without explicit user approval
- ❌ Touching `~/.vercel/auth.json` (the path is wrong for CLI 54.x; correct path is `~/Library/Application Support/com.vercel.cli/`)
- ❌ Deploying to opcquan.com (separate VPS pipeline; doesn't exist in this repo)

---

## 8. When you're stuck

Read this file end-to-end first. If the answer isn't here:

1. Check `git log --oneline -20` on `feat/new-ui` — past fix commits document prior failures
2. Check `git log --all --oneline -- opc-group/scripts/publish.sh` — every publish.sh change has a commit message explaining the bug it fixed
3. Run `bash opc-group/scripts/publish.sh` (dry-run, no flags) — the env-check output tells you exactly what's wrong
4. If still stuck, ask the user with specific evidence (HTTP codes, log lines, file paths)

Don't propose "let's try `vercel deploy --force`" or "let's delete `node_modules` and reinstall" without diagnosing first.
