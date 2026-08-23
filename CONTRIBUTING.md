# OPC Group · Contributing

> 单一事实来源 — 任何贡献者（Codex / Claude / Cursor / 人工）开始工作前**必读**。

## 0. 关键事实速查

| 项 | 值 |
|---|---|
| 分支 | `feat/new-ui`（默认），工作分支 `feature/YYYYMMDD/<slug>` |
| 端口 | 3010（本地 dev） |
| 栈 | Next.js 16.2.9 + React 19 + TS + Tailwind v4 + shadcn/ui + Supabase + Mastra |
| 包管理 | pnpm 11.5.1 |
| 测试 | `node --test tests/*.test.mjs`（无框架，Node 18+ 内置） |
| 部署 | `bash scripts/publish.sh --no-dry-run`（Vercel + gitcode keychain） |

## 1. 工作流（5 步）

1. **看 OpenSpec 现状** — `openspec/changes/` 和 `openspec/changes/archive/`，确认目标 change 状态
2. **创建/恢复 change** — `[$comet-open]` 创建新 change；`[$comet-continue]` 恢复 archive
3. **写代码 + 自测** — `pnpm tsc --noEmit` + `node --test tests/` + `pnpm build`
4. **提交** — Conventional Commits（`feat|fix|chore|docs|refactor(scope): summary`）
5. **不要 `--commit-dirty`** — `admin-*.png`、`.codegraph/`、`supabase/.temp/` 已被 `.gitignore` 排除

## 2. 必须遵守的"不要做"清单

- ❌ **不要**绕过 `publish.sh` 直接 `vercel deploy`（AGENTS.md §1）
- ❌ **不要**修改 `feat/new-ui` 直接（用 `feature/YYYYMMDD/<slug>`）
- ❌ **不要**写 framework-based test（vitest / jest）— 项目用 `node --test`
- ❌ **不要**删除 `_tmp/` 或 `debug-*.ts` — 历史调试脚本，可能有诊断价值
- ❌ **不要**在 commit 里包含 `.next/` 或 `node_modules/`
- ❌ **不要** 推到 master/main — 这两个分支在仓库里不存在

## 3. 必须做

- ✅ **必跑** `pnpm tsc --noEmit`（零新错误）
- ✅ **必跑** `pnpm build`（48 页全部 prerender）
- ✅ **必跑** `node --test tests/*.test.mjs`（既有测试不能破）
- ✅ **必填** commit message 包含 `分支: <name> 保持 (不 merge, 不 push)` 如果是非推送 commit
- ✅ **必看** `opc-group/AGENTS.md` 521 行 — 含 publish.sh 全流程 + troubleshooting

## 4. 遇到阻塞怎么办

| 阻塞类型 | 怎么做 |
|---|---|
| 178 个 TSC 错误 | 多数来自 agent-full-closure 时期，**与本轮工作无关**。按 category 修复，不要逐个改 |
| 磁盘 100% | `rm -rf .next` 释放 1GB；删除 `node_modules/.cache` |
| `agent-full-closure` 待归档 | 需用户确认，**不能**自动 archive |
| publish 失败 | 99% 是 Vercel CLI auth.json 过期，跑 `vercel login` 重生 |
| `git index.lock` 卡住 | `rm -f .git/index.lock`（脚本自动 trap，见 `scripts/git-guard.sh`） |
| Supabase 迁移 | 23 个 DDL 已在 `opc-group/supabase/migrations/`，按 `YYYYMMDDNNNNXX_name.sql` 命名 |

## 5. 必读文档

| 文档 | 位置 | 内容 |
|---|---|---|
| **README** | [README.md](../README.md) | 项目门面：特性、架构、quick start |
| **AGENTS.md** | [AGENTS.md](../AGENTS.md) | 521 行 publish 流程 + troubleshooting |
| **QUICKSTART** | [docs/QUICKSTART.md](../docs/QUICKSTART.md) | 5 分钟跑起来 |
| **DEVELOPMENT** | [docs/DEVELOPMENT.md](../docs/DEVELOPMENT.md) | 日常开发、脚本、约定、性能基线 |
| **DEPLOYMENT** | [docs/DEPLOYMENT.md](../docs/DEPLOYMENT.md) | Vercel / Supabase / Capacitor 部署 |
| **API** | [docs/API.md](../docs/API.md) | REST API 完整参考 |
| **TROUBLESHOOTING** | [docs/TROUBLESHOOTING.md](../docs/TROUBLESHOOTING.md) | 常见问题决策树 |
| **FAQ** | [docs/FAQ.md](../docs/FAQ.md) | 用户与贡献者 FAQ |
| **GLOSSARY** | [docs/GLOSSARY.md](../docs/GLOSSARY.md) | 术语表 |
| **ARCHITECTURE** | [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md) | 完整 ASCII 架构图 |
| **SUPABASE** | [SUPABASE.md](../SUPABASE.md) | 数据库说明 |
| **MASTRA 设计** | [MASTRA_TOPLEVEL_DESIGN.md](../MASTRA_TOPLEVEL_DESIGN.md) | AI 层设计 |
| **ADMIN 分析** | [ADMIN_ANALYSIS_2026-06-24.md](../ADMIN_ANALYSIS_2026-06-24.md) | 管理后台分析 |
| OpenSpec | `openspec/changes/<name>/proposal.md` | 需求背景 + 范围 + 非目标 |
| OpenSpec | `openspec/changes/<name>/design.md` | 架构决策 + 方案选型 |
| OpenSpec | `openspec/changes/<name>/tasks.md` | 任务清单（勾选 = 完成） |
| 验证报告 | `docs/verify-YYYY-MM-DD/REPORT.md` | 13 路由 + 动效验证 |
| 审计 | `docs/analysis/YYYY-MM-DD-*.md` | 问题清单 + 后续计划 |

## 6. 故障排查决策树

```
dev server 跑不起来?
├── 端口 3000/3010 被占用 → lsof -i :3010 | kill -9
├── .next 缓存损坏 → rm -rf .next && pnpm dev
├── 磁盘 100% 满 → rm -rf .next + admin-*.png + .codegraph
└── .env.local 缺失 → 从 .env.example 复制

TS 错误暴增?
├── 新依赖装错版本 → pnpm install
├── 缓存类型 → rm -rf .next && pnpm tsc --noEmit
└── 178 个 pre-existing 错误 → 忽略，聚焦你的改动

publish 失败?
├── Clash 代理没开 → lsof -i :4780
├── Vercel auth 过期 → vercel login
└── git 推送被拒 → 仓库是 gitcode 不是 github
```

## 7. 提交规范

```
<type>(<scope>): <subject>

<body — 为什么而不是什么>

<footer — 关联 issue / breaking change>
```

- **type**: `feat` · `fix` · `docs` · `style` · `refactor` · `perf` · `test` · `build` · `ci` · `chore` · `revert`
- **scope**: 模块名（`auth` / `plaza` / `agent` / `db` / `mobile` / `docs` 等）
- **subject**: 50 字符以内，祈使句，首字母小写，结尾无句号
- **body**: 72 字符换行；解释 *为什么* 这么做、权衡了什么

示例：

```
feat(plaza): add city filter and sort to product list

Why: founders asked to discover products in their own city first, not
by global hot ranking. Sort defaults to "hot" but exposes "new" and
"top" as alt choices so first-time visitors still see signal.

Refs: #142
```

## 8. PR 检查清单

- [ ] 分支名遵循 `feature/YYYYMMDD/<slug>`
- [ ] commit message 遵循 Conventional Commits
- [ ] `pnpm tsc --noEmit` 通过
- [ ] `pnpm build` 通过
- [ ] `node --test tests/` 通过（如果改了逻辑）
- [ ] 没有 untracked 调试文件 / `.env.local` / 截图
- [ ] 改动 ≤ 500 行（多了拆 commit）
- [ ] 重大变更附 OpenSpec 链接
- [ ] 如影响 API，更新 [docs/API.md](../docs/API.md)
- [ ] 如改 UI，附 1-2 张截图
