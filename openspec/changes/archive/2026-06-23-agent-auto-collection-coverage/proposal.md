## Why

`/admin/events`、`/admin/tools`、`/admin/venues` 三个公开页只靠 manual seed(各 5/22/5 条),`extracted_items` 表里 target_type=event/tool/venue 的行屈指可数。根因是**没有 cron 自动源覆盖这三种 target_type**:events/tools/venues 各只有 0-2 个 enabled 源,要么 RSSHub 超时、要么 url-quote 抓不到列表。

## What Changes

- 新增 `HelloGitHub 周刊`(tool/rss,直接 RSS,不依赖 RSSHub)→ 验证 15 条入库
- 新增 2 个 venues flight 源(`opcquan 同城 · 深圳/北京`),dataKey 待验证,**默认 disabled**
- 试验性加 4 个 RSSHub 源(events: SegmentFault/GitHub OPC releases; tools: GitHub Trending/Gitee),后因 RSSHub upstream 持续 10s+ 超时被 disable + last_error 标注
- 禁用 1 个 url-quote 源(GitHub Topics: ai-agent),`fetchUrl` 抓不到 GitHub topics HTML 列表,error="fetch failed"

## Capabilities

### New Capabilities
- `agent-auto-collection-coverage`: 持续补全 events/tools/venues 三个 target_type 的自动源覆盖,避免手动 seed 唯一数据来源

### Modified Capabilities
- (无)

## Impact

- **数据**: tool 类型 extracted_items 从 13 → 28(+15 from HelloGitHub);events/venues 仍为 0(新源都 disabled 或 timeout)
- **代码**: 无代码改动,仅 DB seed 调整
- **测试**: `pnpm agent:run` 验证 HelloGitHub persisted=15;RSSHub 源 timeout 验证后 disable
- **依赖**: 无新增,直接 RSS + RSC flight
- **风险**: 低 — 只是 DB seed + 上游超时验证
- **回滚**: UPDATE `enabled` 字段即可

## 后续待办(本次未做)

1. **events**: 自建 RSSHub 实例,或爬 opcquan community 页(每个 community 都有 events 子域)
2. **tools**: 启用 `Gitee 推荐` 但改用国内 mirror 或自托管 RSSHub
3. **venues**: 跑 `/local/shenzhen`、`/local/beijing` 等子页,验证 `dataKey="venues"` 真存在;若不存在,改用 `cities` + 子页爬取的复合源
4. **bulk-approve workflow**: 200+ 行 pending_review 阻塞,需要 admin 主动 /admin/review 批量批准
