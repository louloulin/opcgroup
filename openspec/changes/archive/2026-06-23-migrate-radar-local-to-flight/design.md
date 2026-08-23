# Design: migrate-radar-local-to-flight

## Context

`scripts/seed-real-sources.ts` 的 `opcquan.com 雷达` 和 `opcquan.com 同城` 两个源用了 `kind: "html-scrape"`,但 opcquan 是 Next.js App Router 应用,**所有数据都在 `__next_f.push()` RSC 编码里**,HTML body 不暴露 `initial<X>` 数组。所以 `fetchHtmlScrape` 即使配上正确的 `listUrl + itemSelector` 也抓不到任何东西。

更糟的是,seed 用的 `selectors.container/items` schema 与 `fetchHtmlScrape` 期望的 schema 不一致 —— `fetchHtmlScrape` 抛 `fetchHtmlScrape: listUrl + itemSelector are required` 然后被 orchestrator 的 catch 吞,这条数据源持续"失败但不报错"。

**审计参考**: `docs/AUDIT-2026-06-23-data-pipeline.md` 第 4 节 P1 第 3 条(严重,数据"少很多"直接相关)。

## Goals / Non-Goals

**Goals**:
- 把 radar 改成 flight 抓 RSC `issues` 数组,真实验证 41 条入库
- 把 local 改成 flight + 标记 disabled,留下 dataKey=`cities` 作为后续 per-city 子页源的起点
- 保持 seed-real-sources.ts 作为 source of truth,后续 reseed 不会回到坏状态

**Non-Goals**:
- 不改 fetch-flight 抓取器本身
- 不新增 per-city flight 源(留给后续 change)
- 不解决 bulk-approve 阻塞(150+ 行 pending,需 admin 手动批)

## Decisions

### Decision 1: 直接改 seed 脚本 + DB UPDATE,不上线新代码

**Why**: 这是 config-only 改动,没有 runtime 行为变化(flight 抓取器已经 prod 路径)。先 UPDATE DB 拿到 radar 41 条数据,再 sync seed 脚本防止 reseed 回退坏状态。

**Alternatives considered**:
- 加 migration 文件 → schema 没动,只是 config 数据;overkill
- 改 fetch-flight 兼容字符串数组 → 范围大,本次 fix 不必要

### Decision 2: local 标 disabled 而不是删

**Why**: cities 数据是真实 opcquan 数据,留着让 admin 看到"这个源存在但 disabled",加上清晰的 `last_error` 解释。比直接删更透明。

## Risks

- **Risk 1**: seed-real-sources.ts 的 `config` 与 DB 不一致(本地有 stale 副本) → 已 UPDATE DB,seed 脚本会 reseed 到新 config,反而更一致
- **Risk 2**: radar 的 `mapping.urlPathField: "issueNo"` 走 `/radar/41` → 假设 opcquan 用这个 URL 模式,未验证。先跑一次让数据进 `extracted_items`,后续 `/radar/[id]` 路由会消费

## Verification

- [x] UPDATE DB,running `pnpm agent:run` → radar `persisted=41`,`last_run_status=ok`
- [x] local `enabled=false` + `last_error` 解释
- [x] seed 脚本更新匹配 DB
- [x] production 没改(只是 DB config 改),自动 cron 下次跑会用新 config
