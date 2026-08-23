# Release Drafter

OPC Group uses Release Drafter to auto-generate the CHANGELOG and GitHub Release notes from merged PRs.

## How it works

1. PRs are labeled according to Conventional Commits (`feat:`, `fix:`, `chore:`).
2. When a PR merges, Release Drafter notes the label and updates the draft release.
3. When you push a tag like `v0.2.0`, the draft release is published.

## Required Labels

| Commit prefix | Release label |
| --- | --- |
| `feat` | `🚀 Features` |
| `fix` | `🐛 Bug Fixes` |
| `perf` | `⚡ Performance` |
| `refactor` | `♻️ Refactoring` |
| `docs` | `📝 Documentation` |
| `test` | `✅ Tests` |
| `build` / `ci` | `🔧 Build/CI` |
| `chore` / `style` | `🔨 Maintenance` |
| `BREAKING CHANGE:` | `⚠️ Breaking Changes` |

## Tag a release

```bash
git tag -a v0.2.0 -m "v0.2.0 — Marketplace v1 GA"
git push origin v0.2.0
```

Then check the **Releases** page and publish the auto-drafted notes.
