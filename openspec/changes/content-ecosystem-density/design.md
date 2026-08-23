## Context（2026-06-27 真实代码审计）

- `src/lib/agent/orchestrator.ts:221-280` 的 `runAgent()` 串行处理所有 enabled sources
- `src/lib/supabase/data-service.ts` 22 个 export / 7 个 entity safe*()，**前端 list 页已全部接通**（news/plaza/radar/communities/events/tools/venues）
- 选择器自学习 4 attempts 已实现：1-3 旋转候选 / 4 LLM 反推（仅 html-scrape）
- 23 data_sources / 9 失败（ADMIN_ANALYSIS_2026-06-24.md 快照，**需重新跑 `agent:status` 拿实时数**）
- 4 工具 + 5 workflows + 3 agents（`src/mastra/`）功能完整，缺的是**真实源 + 并发 + 学习面板可视化**

**对齐的现有 spec**：`agent-auto-collection-coverage` / `agent-self-learning` / `curator-agent` / `source-kind-completeness`

## Goals / Non-Goals

**Goals**:
- 真实可跑源 ≥ 50 个，失败率 ≤ 5%
- 每日 review_queue 新增 ≥ 10 条
- 全量批跑 ≤ 60s（concurrency=8）
- 选择器自学习 24h 内 learned 数量可观测
- LLM 评分去重率提升 ≥ 30%

**Non-Goals**:
- 不做付费 API
- 不做反爬对抗
- 不做内容版权清洗
- 不改前端 UI（等 ui-vitality-refresh）

## Decisions

### 1. 并发用 `p-limit` 而不是 `Promise.all`

**决策**: `pLimit(8)` 包装每个 source 处理函数。  
**理由**: 14+ 源全 `Promise.all` 会瞬间打爆 Supabase 连接池（默认 20） + 触发 LLM 限流。p-limit 限制为 8，留余量给其他请求。

### 2. 评分 prompt 注入"近 5 条相似"通过 SQL 查询，不进 LLM 上下文过载

**决策**: `data_sources.config.target_type` 表查最近 5 条标题（按 created_at desc），截断到 200 字/条。  
**理由**: 5×200=1000 字符 ≈ 250 tokens，deepseek-chat 完全 OK；塞太多会冲淡 prompt 焦点。

### 3. 触发 LLM 自学习的门槛从 3 次降到 2 次

**决策**: attempt 2 失败就触发 `learnSelectors()`（不再等 3 次）。  
**理由**: LLM 反推 selector 一次 ≈ 3s + ¥0.01，早触发早恢复。

### 4. 失败源修复优先级：HTML 选择器 > RSS 重定向 > 整源替换

**决策**: 9 个失败源里 5 个 HTML 选择器漂移（修 selector 即可），4 个 RSS 永久失效（换源）。  
**理由**: HTML 选择器是"已投资资产"，优先救活；RSS 失效换新成本低。

## Risks / Trade-offs

- [50 源 × 8 并发 = 8 个同时 LLM 调用] → deepseek 限流 60 req/min，留 6 req/min 给 chat UI
- [selector 频繁更新导致源不稳定] → learned selectors 24h 缓存，失败 3 次才回滚
- [LLM 评分成本] → 评分用 deepseek-chat（¥0.001/条），50 源 × 24 items = ¥1.2/日
- [p-limit 内存占用] → Node 默认无限，p-limit 8 ≈ 零内存压力
