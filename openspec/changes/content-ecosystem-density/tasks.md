## Tasks — file:line precise（基于 2026-06-27 真实代码审计）

### 根因与现状（再确认）

- `src/lib/agent/orchestrator.ts:221-280` 的 `runAgent()` **串行 for-loop** 处理所有 enabled sources（无并发控制）
- `src/lib/supabase/data-service.ts` 22 个 export，7 个 entity 都有 `safe*()` fallback，**前端 list 页已全部接通**
- 选择器自学习**已实现 4 attempts**：1-3 旋转候选 / 4 LLM 反推（仅 html-scrape）
- 当前 23 个 data_sources / 9 失败（来自 ADMIN_ANALYSIS_2026-06-24.md 的快照，**需重新跑 `agent:status` 拿实时数**）

### Phase 1: 真实源清单 + seed

- [ ] **1.1** 跑 `pnpm agent:status` 拿实时 23 源健康度快照（基线）
- [ ] **1.2** 整理 30+ 目标源清单：政策（工信部/科技部/各省工信厅 RSS）10 个 + 城市动态（深圳/北京/上海/杭州/成都各 1 RSS 或 HTML scrape）5 个 + 活动（OPC 大赛 / 创业沙龙 / 黑客松）8 个 + 工具（ProductHunt 中文 / 少数派 / 利器）5 个 + 社区运营（已建社区的微信公众号 RSS）5 个
- [ ] **1.3** 写 `scripts/seed-real-sources-v2.ts`：批量 upsert，target_type 分布：community=8 / product=6 / news=8 / radar=4 / event=8 / tool=4 / venue=2
- [ ] **1.4** 验证：`pnpm db:types` 重生成 → 跑 seed → 验证 `data_sources` count ≥ 50，enabled ≥ 40

### Phase 2: Orchestrator 加并发（最大性能提升点）

**当前**: `src/lib/agent/orchestrator.ts:244` `for (const source of sources)` 串行
**目标**: 改成 `Promise.all` + p-limit 模式，并发度可配置

- [x] **2.1** `orchestrator.ts:223` 函数签名加 `concurrency?: number` 参数（默认 8）— **cf3f55f** ✅
- [x] **2.2** `orchestrator.ts:244` 替换串行 for 为 `pLimit(concurrency)` 包装 — **cf3f55f** ✅ (runAgent → Promise.all + pLimit(8))
- [ ] **2.3** 跑 `pnpm agent:run` 全量，记录总耗时基线（目标：从 N×5s 降到 N×5s/8）— 待真实环境跑（需 Supabase + LLM）
- [x] **2.4** `/api/admin/agent/run/route.ts:30` 接受 `body.concurrency` 参数，admin UI 可调 — **cf3f55f** ✅ (clamp [1, 16])

### Phase 3: LLM 评分 prompt 升级

**当前**: `src/mastra/tools/score-content.ts:18` 起，id="score-content"，无"近 5 条相似"上下文
**目标**: 注入最近 5 条已入库相似标题，避免重复入库

- [ ] **3.1** `score-content.ts` 加 input param `recentSimilar: string[]`（默认空数组）
- [ ] **3.2** SYSTEM prompt 加："以下 5 条已入库相似内容，请避免重复：${recentSimilar.join('\n')}"
- [ ] **3.3** orchestrator 调用 score 前，从 `data_sources.config.target_type` 表查最近 5 条
- [ ] **3.4** A/B 对比：原 prompt vs 新 prompt，重复率从基线下降 ≥ 30%

### Phase 4: 选择器自学习增强

**当前**: 失败 3 次后 attempt 4 才触发 LLM（只在 html-scrape kind）
**目标**: 失败 2 次就触发，并把 learned selectors 持久化到 `data_sources.config.selectors_learned`

- [ ] **4.1** `orchestrator.ts` 把 attempt 4 触发条件改为：连续 2 次返回 0 条（不是 3 次）
- [ ] **4.2** selector-learner.ts 已实现 `learnSelectors()`，验证它能写回 `data_sources.config.selectors_learned`
- [ ] **4.3** 新增 `/api/admin/agent/memory/route.ts`：返回最近 24h `agent_memory` 记录（按 result_kind 分组）
- [ ] **4.4** `/admin/agent` 学习面板接这个 API：显示"今天学到了 3 个新选择器"+"3 个源自动 disable"

### Phase 5: 修 9 个失败源

- [ ] **5.1** 跑 `pnpm agent:status` 列出 9 个失败源的具体错误
- [ ] **5.2** 5 个 HTML 选择器更新：手动 inspect HTML，更新 `config.selector_candidates`
- [ ] **5.3** 4 个 RSS 重定向：改用新 URL 或换源
- [ ] **5.4** 跑 `pnpm agent:run` 全量，验证失败源 ≤ 2 个（≤ 5%）

### Phase 6: 列表页全量接通（已部分完成，需补全）

**当前状态（已审计）**:
- ✅ `/news` → `getNewsSafe()` (line 255)
- ✅ `/plaza` → `getProductsSafe()` (line 188)
- ✅ `/radar` → `getAllRadarIssuesSafe()` (line 214)
- ⚠️ `/communities` → 用客户端 component `CommunitiesList` 单独模式
- ✅ `/events` → `safeEvents()` (line 313)
- ⚠️ `/tools` → 需检查是否用 `safeTools()`
- ✅ `/venues` → `safeVenues()` (line 319)

- [ ] **6.1** `/tools` 验证：grep `safeTools`，如果没有，加 fallback
- [ ] **6.2** `/events` 验证：补"即将开始"过滤（date ≥ today）
- [ ] **6.3** `/radar` 验证：补按 issue 倒序的 sort toggle
- [ ] **6.4** `/plaza` 验证：补"最近 7 天新增"标识（用 `created_at`）
- [ ] **6.5** 全部 list 页加 `loading.tsx`（与 ops-admin-polish 同步）

### Phase 7: 验证

- [ ] **7.1** 数据流端到端：DB → list 页 → 详情页 curl 验证（7 个 list + 7 个 detail）
- [ ] **7.2** 性能：单源抓取 ≤ 8s，全量 50 源 ≤ 60s（concurrency=8）
- [ ] **7.3** 内容质量：随机抽 30 条 review_queue 人工评分 ≥ 70% 合格
- [ ] **7.4** LLM 成本：deepseek-chat 控制在 ¥10/日

### 不做（明确非目标）

- ❌ 付费 API（天眼查/企查查等）
- ❌ 反爬对抗（仅尊重 robots.txt）
- ❌ 内容版权清洗（仅去重 + 截断）
- ❌ 改前端 list 页 UI（等 ui-vitality-refresh）
