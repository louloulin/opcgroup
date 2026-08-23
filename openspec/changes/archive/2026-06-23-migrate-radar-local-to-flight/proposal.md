## Why

`opcquan.com 雷达 (radar)` 和 `opcquan.com 同城 (local)` 两个数据源在 `scripts/seed-real-sources.ts` 里是 `kind: "html-scrape"` 配 `selectors.container/items`。`fetchHtmlScrape` 实际期望的 schema 是 `listUrl + itemSelector`,这两个 seed 行的 config 用了错 schema,所以每次 cron 跑都抛 `fetchHtmlScrape: listUrl + itemSelector are required`,连续 N 次 last_run_status=failed,完全没有数据入库。但 opcquan 是 Next.js RSC app,真实数据在 `__next_f.push()` 编码里,**html-scrape 抓不到**。

## What Changes

- 把 `opcquan.com 雷达` 改 `kind: "flight"`,`dataKey: "issues"`(已确认真实存在于 RSC payload,41 个 issue,字段 `issueNo`/`publishedAt`/`title`)
- 把 `opcquan.com 同城` 改 `kind: "flight"`,`dataKey: "cities"`(18 个城市字符串);**默认 disabled**,因为 `cities` 是字符串数组,fetch-flight 当前只支持对象数组
- 已经在生产 DB 实际跑过:radar 一次性 persisted 41 条;local 因为字符串数组 disabled
- 同时更新两个源的 `last_error` 字段解释清楚为什么 disabled

## Capabilities

### New Capabilities
- `opcquan-flight-fix`: 把 opcquan 子域从 `html-scrape` 迁到 `flight` 抓取 RSC payload,数据可入库

### Modified Capabilities
- (无)

## Impact

- **代码**: 改 `scripts/seed-real-sources.ts` 两个源条目
- **数据**: 直接 UPDATE `data_sources` 行;新增 41 个 `extracted_items`(target_type=radar);本地源标记 disabled
- **测试**: `pnpm agent:run` 后 `data_sources.last_run_status` 从 `failed` 变为 `ok`,`last_run_items=41`
- **依赖**: 无新增,复用现有 flight 抓取器
- **风险**: 低 — 只是改 config,fetch-flight 已经是 prod 路径
- **回滚**: UPDATE `kind` 回 `html-scrape` + 把 `selectors.container/items` 加回去
