## Why

OPC Group 当前内容仅来自 `seed.sql` 的 16 个社区 + 6 个产品 + 5 条新闻 + 3 期雷达，覆盖度严重不足。访客看到的"全国 OPC 生态"实际只是 5 月份手写数据。AI Agent 已能跑 RSS/JSON/CSV/HTML 5 种数据源，但实际只配了 23 个源（其中 9 个失败），缺：全国政策源、城市动态源、活动报名源、工具新品源、社区运营源。

## What Changes

- 新增 30+ 个真实数据源，覆盖：政策（工信部 / 科技部 / 各省工信厅）、城市（深圳/北京/上海/杭州/成都/...动态）、活动（OPC 大赛 / 创业沙龙）、工具（ProductHunt 中文 / 少数派 / 利器）
- 跑通 `agent:run` 批量抓取，建立"日更内容流"
- 抽取去重 + LLM 评分入库，review queue 涌现 ≥ 50 条待审
- `/plaza` `/radar` `/news` `/tools` 列表页全部从 Supabase 实时拉（已部分实现，需补全）

## Capabilities

### New Capabilities
- `real-data-sources`: 30+ 真实可跑数据源
- `agent-batch-harvest`: 批量抓取 + 评分 + 入库流水线
- `review-queue-density`: review_queue 涌现机制（高频低噪声）

### Modified Capabilities
- `agent-auto-collection-coverage`: 受益于真实源扩充
- `curator-agent`: 评分 prompt 适配新源

## Impact

- `supabase/seed-data-sources.ts` + 新增 `seed-real-sources-v2.ts`
- `src/lib/agent/orchestrator.ts`（并发度从 3→8）
- `scripts/list-all-sources.ts`（按 target_type 统计）
