# Design: agent-auto-collection-coverage

## Context

`extracted_items` by target_type 当前(commit 后):

| target | 行数 | 来源 |
|---|---|---|
| community | 17 | opcquan flight (communities) |
| news | 98 | 36kr + infoq RSS + opcquan flight (news) |
| product | 40 | opcquan flight (plaza + plaza-projects) |
| radar | 41 | opcquan flight (radar,本次新加) |
| tool | 28 | HelloGitHub RSS(本次新加) + sspai RSS |
| event | 0 | **无 cron 源** |
| venue | 0 | **无 cron 源** |

events/tools/venues 的 public 表(events=5, tools=22, venues=5)全靠 `scripts/seed-events-tools-venues.ts` 手工 seed,没有 cron 自动增量。

## Goals / Non-Goals

**Goals**:
- 给 tool 加至少一个稳定的 RSS 源(HelloGitHub),不依赖 RSSHub upstream
- 给 event/venue 各加 flight 试验源,即使 disabled 也保留可发现性
- 把 RSSHub-based 失败的源记录 `last_error`,方便后续复活

**Non-Goals**:
- 不改 fetch-flight 抓取器(留给 per-city venues 真正需要时)
- 不自建 RSSHub(超出本次范围)
- 不实现 bulk-approve UI 自动化(留给 admin)

## Decisions

### Decision 1: 优先直接 RSS,不依赖 RSSHub

**Why**: RSSHub 公共实例上游频繁 10s+ 超时,本次跑就 4/6 RSSHub 源全 timeout。HelloGitHub 是直接 RSS(`https://hellogithub.com/rss`),不依赖任何聚合器,实测稳定 15 条/次。

### Decision 2: per-city venues 先 disabled

**Why**: `/local/shenzhen` 等子页的 dataKey 没验证(可能没有标准 `venues` 数组,可能是 `places`/`items`/`shops`)。先 disabled + last_error 解释,等 admin 确认 dataKey 再启用,避免 noise。

### Decision 3: 不在 orchestrator 加 auto-approve

**Why**: bulk-approve 是 admin 决策,不该在 agent 里硬编码。审计记录 `actor` 字段需要真实用户,LLM 决策也不可靠。/admin/review 已有 UI 批 50/页。

## Risks

- **Risk 1**: HelloGitHub 失效 → 加 `last_error` 监控,失败时 admin 收到 4 个 RSS sources 的健康度信号
- **Risk 2**: venue 子页 RSC 结构变化 → 同 radar,改 flight config 时快速修复

## Migration / Rollback

- 无 schema migration
- 单 DB UPDATE 即可禁用/启用
- seed 脚本不写入本次新源(避免 reseed 重复插入)
