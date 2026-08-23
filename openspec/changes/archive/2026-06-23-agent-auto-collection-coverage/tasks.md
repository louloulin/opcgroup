# Tasks: agent-auto-collection-coverage

## 1. Tool cron sources
- [x] 1.1 新增 `HelloGitHub 周刊` rss 源 → tool,enabled=true → 验证 persisted=15
- [x] 1.2 新增 `GitHub Trending (RSSHub)` rss 源 → tool,enabled=true → 验证超时后 disable
- [x] 1.3 新增 `Gitee 推荐 (RSSHub)` rss 源 → tool,enabled=true → 验证超时后 disable
- [x] 1.4 禁用 `GitHub Topics: ai-agent` url-quote(抓不到 GitHub topics 列表)

## 2. Event cron sources
- [x] 2.1 新增 `SegmentFault 活动 (RSSHub)` rss 源 → event,enabled=true → 验证超时后 disable
- [x] 2.2 新增 `GitHub OPC releases (atom)` rss 源 → event,enabled=true → 验证超时后 disable
- [x] 2.3 新增 `36氪 创投事件 (RSSHub)` rss 源 → event,enabled=false(初次就 disabled,last_error 标注 RSSHub 风险)

## 3. Venue cron sources
- [x] 3.1 新增 `opcquan 同城 · 深圳 venues` flight 源 → venue,enabled=false(dataKey 待验证)
- [x] 3.2 新增 `opcquan 同城 · 北京 venues` flight 源 → venue,enabled=false(dataKey 待验证)

## 4. Verification
- [x] 4.1 `pnpm agent:run` → HelloGitHub persisted=15,其他 RSSHub 源 timeout,disabled 源 last_run_status=—
- [x] 4.2 `pnpm agent:status` → 所有 enabled 源 last_run_at 落地
- [x] 4.3 `extracted_items` by target: tool=28(+15),radar=41,event=0,venue=0

## 5. Spec alignment
- [x] 5.1 三条 REQUIREMENT(Tool RSS without RSSHub, Venue disabled with explanation, Failed sources have last_error)被覆盖
- [ ] 5.2 标完 task 请求 archive
