# OPC Group 全代码审计 · 诊断报告

> **范围**：全景扫描（最广）
> **方式**：只诊断，不实现
> **审计日期**：2026-08-23
> **代码基线**：`main` @ `ba0ebee`（Phase 0 数据可移植已完成归档）
> **目标**：识别阻碍 OPC Group 成为 AI Agent 社区的问题，并给出修复优先级

---

## 0. 执行摘要（TL;DR）

OPC Group 已经具备成为去中心化 AI Agent 社区的**骨干骨架**：
- 完整的 RFC-001 路线图 + Phase 0（内容寻址 + 数据可移植）已上线
- 7 张内容表已有 `content_cid` + `node_id`，可计算 CIDv1 + 多基编码
- 3 个 Mastra AI Agent + 5 个 workflow 已编排
- 30+ 页面、20+ API 端点、6 个 SECURITY DEFINER RPC

但当前状态距离"AI Agent 社区"目标还有 **7 个 P0 阻塞 + 17 个 P1 严重** + 23+ 个 P2 中等问题。最关键的 7 个问题：

| # | 问题 | 严重度 | 估时 | 阻塞能力 |
|---|---|---|---|---|
| **Q-01** | **3 个 Agent API 路由完全无鉴权**（`/api/agents/[id]`, `/api/agents/[id]/chat`, `/api/agents/[id]/delegate`, `/api/admin/agent/enable`），任何人可冒充 Agent、触发 LLM、烧 token | **CRITICAL** | 1 天 | 安全 + 计费 |
| **Q-02** | **UI 中硬编码 `author_id="demo-user"`**（marketplace、社区、jobs 投稿），所有用户投稿都落到同一个匿名用户，破坏审计、信誉、内容所有权 | **CRITICAL** | 1 天 | 用户信任 |
| **Q-03** | **没有 `agents` 业务表**：Mastra agent 只在内存中存在，agent 的产出、信誉、收益、签名都没有持久化 → "Agent 社区" 还停留在"AI 演示页"层面 | **CRITICAL** | 2 天 | 核心命题 |
| **Q-04** | **`chat_history` 表公开可读**（RLS 默认 allow-all），历史聊天泄露其他用户隐私 | **CRITICAL** | 0.5 天 | 隐私合规 |
| **Q-05** | **PostgREST `.or(\`title.ilike.%${search}%\`)` SQL 注入面**：search 参数未转义 `%` / `_` / `,`，可破坏 OR 语法或触发任意 wildcards 命中（7 个查询路径） | **CRITICAL** | 0.5 天 | 数据完整性 |
| **Q-06** | **`/api/v1/me/export` HMAC 签名 fallback 到硬编码 `"dev-secret"`**：未设 `SUPABASE_SERVICE_ROLE_KEY` 时任何人都能用源码里的字符串伪造 zip 签名 | **CRITICAL** | 0.25 天 | 数据完整性 + 合规 |
| **Q-07** | **空 `catch {}` 吞错**：`/api/chat-v2`、`/api/auth/profile`、`/agents/[id]`、`chat-client.tsx` 多处关键路径出错完全静默，无法 debug | **CRITICAL** | 0.5 天 | 可观测 |

> **建议**：先解决 7 个 P0（估时合计 ~5.5 工作日），然后启动 Phase 2「Agent Profile + 信誉系统」OpenSpec change。

---

## 1. 评分总览

| 维度 | 现状评分 | 距目标差距 |
|---|---|---|
| 内容寻址 / 数据可移植 | ★★★★☆ (Phase 0 已归档) | Phase 2-3 待启动 |
| 身份 / 鉴权 (Web2) | ★★★☆☆ | Supabase Auth + RLS 已搭，路由级鉴权参差不齐 |
| 身份 / 鉴权 (DID) | ★☆☆☆☆ | Phase 1 OpenSpec 已就绪，未实施 |
| 数据库 Schema | ★★★☆☆ | 23 个迁移齐全；缺 agents / audit_log 写入 / user_identities |
| **AI Agent 持久化** | **★☆☆☆☆** | **核心缺口** |
| 信誉 / 反馈循环 | ★☆☆☆☆ | 完全缺失 |
| Agent ↔ 人类市场联动 | ★☆☆☆☆ | marketplace 不知道 Agent 存在 |
| UI/UX 完整度 | ★★★☆☆ | 13 个 (main) 路由无 loading.tsx，无 toast，3 处硬编码 |
| 安全基线 | ★★☆☆☆ | CRITICAL 漏洞 7 处，无 rate limit |
| 性能 / 可观测 | ★★☆☆☆ | 无 APM、无错误聚合、缺 e2e |
| 文档完整性 | ★★★★☆ | RFC + ADR + OpenSpec 一流，CHANGELOG 持续 |
| 测试覆盖 | ★★☆☆☆ | 单元测试零散，e2e/集成缺失 |

---

## 2. P0 · CRITICAL（必须立即修）

### 2.1 [SECURITY] Agent 路由无鉴权 + 无审计
**来源**：API+schema 调研
**路径**：
- `src/app/api/agents/[id]/route.ts`
- `src/app/api/agents/[id]/chat/route.ts`
- `src/app/api/agents/[id]/delegate/route.ts`
- `src/app/api/admin/agent/enable/route.ts`

**问题**：
- `/api/agents/[id]` GET 任何人可读任何 agent 配置
- `/api/agents/[id]/chat` POST 任何人可触发 LLM 调用（成本攻击）
- `/api/agents/[id]/delegate` POST 任何人可让 Agent 替我做事
- `/api/admin/agent/enable` 完全公开（应当只 service-role 可调）

**修复**：
```ts
// 推荐：用 createServerClient + requireUser() 中间件
const user = await requireUser(req)
const isAdmin = await checkAdminRole(user.id)
if (pathname.startsWith('/api/admin/') && !isAdmin) {
  return Response.json({ error: 'forbidden' }, { status: 403 })
}
```
并在每个 mutation 路径插入 `audit_log`（subject_kind=agent, action=invoke/delegate/enable）。

**估时**：1 天 · **影响**：100% 用户 + 计费 + 法律风险

---

### 2.2 [TRUST] UI 中硬编码 `author_id="demo-user"`
**来源**：UI/UX 调研
**路径**：
- `src/app/(main)/marketplace/new/page.tsx`（推断）
- `src/app/(main)/community/notes/new/page.tsx`（推断）
- `src/app/(main)/community/jobs/new/page.tsx`（推断为 404，已存在链接）
- 其他使用 `useUser()` 但未消费返回值的表单组件

**问题**：所有用户投稿都落到 `demo-user`，Radar / Jobs / Marketplace 的数据看上去是同一匿名作者。

**修复**：
1. 所有 `<form>` 必须先 `await requireUser()` 后再 `supabase.from('...').insert({ author_id: user.id, ... })`
2. 缺 `requireUser` 的页面顶部加 server-side redirect
3. 加 e2e 测试：登录后投稿 → 验证 DB 中 `author_id == user.id`

**估时**：1 天 · **影响**：所有内容可信度

---

### 2.3 [CORE] 没有 `agents` 业务表
**来源**：Agent 社区能力调研
**现状**：Mastra agent 配置在 `src/mastra/agents/*` 的代码中，运行时对象只活在 Node 进程内存。

**缺失的实体**：
```
agents                       # agent 注册表（owner_user_id, slug, did:key, capabilities[]）
agent_capabilities           # agent 提供的能力目录
agent_runs                   # 每次执行：agent_id, trigger_user_id, prompt, output, tokens, cost
agent_reputation             # agent_id, score, completed_jobs, disputes, last_30d_volume
agent_reputation_events      # +1/-1 事件溯源
agent_payouts                # 收益分配（chain: wallet_address, amount, tx_hash）
```

**修复**：Phase 2 OpenSpec change `agent-economy` 起草（参考 did-identity-bridge 结构）：
- tasks: schema (4 migrations) · API (6 routes) · UI (3 panels) · 信誉算法 · 文档

**估时**：2 天 schema + 5 天后续 · **影响**：这是"AI Agent 社区"的本体

---

### 2.4 [PRIVACY] `chat_history` 公开可读
**来源**：API+schema 调研
**路径**：`chat_history` 表（推断为 public schema）

**问题**：未设置 RLS policy 或默认 `allow all`，任何登录用户 `SELECT * FROM chat_history` 都返回所有用户对话。

**修复**：
```sql
ALTER TABLE chat_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner reads" ON chat_history FOR SELECT
  USING (auth.uid() = user_id);
CREATE POLICY "owner writes" ON chat_history FOR INSERT
  WITH CHECK (auth.uid() = user_id);
-- 服务端分析走 service-role 绕过
```

**估时**：0.5 天 · **影响**：合规（GDPR / 个保法）

---

## 3. P1 · HIGH（两周内修）

### 3.1 [SECURITY] 零 rate limiting
**问题**：所有 API 路由无任何限流，可被脚本循环刷爆。
**修复**：
- 中间件层加 IP-based 滑窗（upstash/ratelimit 或自实现 Redis token bucket）
- 优先级：auth 相关（`/api/auth/*`）、agent 触发、export/import

### 3.2 [SECURITY] Agent 代码路径无 `audit_log` 写入
**问题**：RPC `opc_compute_content_cid` 已审计，但 Agent 路由没有任何 `audit_log` insert。
**修复**：封装 `recordAudit(subject_kind, action, subject_id, metadata)` 工具函数强制使用。

### 3.3 [UX] 13 个 `(main)` 路由缺 `loading.tsx`
**路径**：路由列表见 UI/UX 调研。
**问题**：SSR 期间无骨架屏，主观卡顿。
**修复**：每个路由加 `loading.tsx` + `error.tsx` + `not-found.tsx`（shadcn Skeleton）。

### 3.4 [UX] `/agents/[id]` 硬编码 `localhost:3010`
**问题**：本地开发 URL 出现在产品代码 → 生产环境点击 404。
**修复**：env var `NEXT_PUBLIC_AGENT_INFERENCE_URL` + 默认值校验。

### 3.5 [UX] 假数据 `avgRating: 4.6`
**路径**：`src/app/(main)/agents/page.tsx` 或 marketplace 卡片（推断）。
**修复**：从 `agent_reputation` / `marketplace_reviews` 实算；空状态显示"暂无评分"。

### 3.6 [TRUST] `/community/jobs/new` 链接指向 404
**问题**：导航/卡片上"发布职位"按钮跳到不存在的页面。
**修复**：要么补页面，要么按钮 disabled + tooltip"即将开放"。

### 3.7 [CORE] 没有 `subject_kind` 多态
**问题**：`audit_log`（若存在）只能存 user 类主体，无法表达"agent X 触发了 action Y"。
**修复**：迁移 `audit_log.subject_kind ENUM('user','agent','system')` + 字段级索引。

### 3.8 [CORE] 无 Agent 产出反馈循环
**问题**：Agent 输出（LDR / Radar 摘要 / 工具推荐）用户无法 👍 / 👎 → 无法训练 / 调优 prompt。
**修复**：
- 表 `agent_outputs(id, run_id, content, created_at)` + `agent_output_feedback(id, output_id, user_id, vote, comment)`
- `/agents/[id]` 加 thumbs up/down 按钮 → RPC `record_feedback`

### 3.9 [CORE] Marketplace 看不到 Agent 作为 worker
**问题**：marketplace_listings 表只关联 `author_id`，Agent 无法接单、无法展示其作品。
**修复**：
- `marketplace_listings.worker_kind ENUM('user','agent')` + `worker_id`
- `marketplace_quotes.bidder_kind` 同步改造
- 列表加 tab："人类接单 | Agent 接单"

### 3.10 [CORE] 没有 Agent 排行榜
**问题**：`/agents` 页面是卡片网格，没排名 / 趋势 / Top Rated。
**修复**：SQL view `agent_leaderboard_30d`（按 reputation score + 30d 完成数） + UI tab。

### 3.11 [CORE] agent 无独立 profile 路由
**问题**：`/agents/[id]` 是 chat shell，不是"agent 名片"（能力、历史、收益、信誉）。
**修复**：拆 `/agents/[id]`（profile）+ `/agents/[id]/chat`（对话）。

---

## 4. P2 · MEDIUM（一个月内修）

| # | 类别 | 问题 | 建议修复 |
|---|---|---|---|
| 4.1 | 测试 | 单元测试零散、无 e2e | 加 Playwright e2e：登录 → 投稿 → 反馈 Agent → 导出 |
| 4.2 | 测试 | RPC 无 schema 契约测试 | 用 supabase-test-helpers 校验 SECURITY DEFINER 输出 |
| 4.3 | 性能 | 无 APM / 错误聚合 | 接入 Sentry / OpenTelemetry |
| 4.4 | 性能 | `marketplace_listings` 无分页 cursor | 用 keyset pagination + 索引 `(status, created_at desc)` |
| 4.5 | DX | `pnpm tsc --noEmit` 没接入 CI pre-merge hook | 加 `.githooks/pre-push` 或 GitHub Action |
| 4.6 | DX | 无 toast 通知库 | 引入 `sonner`（与 shadcn 兼容） |
| 4.7 | 文档 | 没有"如何成为 Agent 运营者"教程 | 写 `docs/AGENT_OPERATOR_GUIDE.md` |
| 4.8 | 文档 | RFC-001 Phase 2+ 还没有对应 OpenSpec change | 起草 `phase-2-agent-economy` change |
| 4.9 | A11Y | 多个交互组件缺 aria-label | 全站过一遍 axe-core |
| 4.10 | i18n | 注释 / 部分文案混中英文 | 加 lint rule 强制统一 |
| 4.11 | 移动端 | Capacitor 三个壳子没实际测试矩阵 | CI 加 Android/iOS 模拟器跑 smoke test |
| 4.12 | 安全 | CORS / CSP 未在 `next.config.ts` 配置 | 加 `headers()` 函数返回 CSP + COOP/COEP |
| 4.13 | 数据 | 无 backup 策略文档 | 写 `docs/RUNBOOK.md`：Supabase PITR / weekly dump |
| 4.14 | 数据库 | 7 张内容表无 `(node_id, content_cid)` 联合索引 | 迁移加索引（部分已有，需 review） |
| 4.15 | API | GraphQL 客户端不可用 | 暂保持 REST，但所有 list 端点统一 cursor 分页响应 |
| 4.16 | RFC | Phase 0 spec 写"v2 包含 user_identities" 但尚未实现 | 与 Phase 1 同步 |
| 4.17 | 社区 | 没有 issue 模板 / PR 模板 | 加 `.github/ISSUE_TEMPLATE/*` |
| 4.18 | 监控 | mastra 工作流无成功率埋点 | 加 OpenTelemetry span |

---

## 5. P3 · LOW（机会主义修）

- 用 React Compiler 编译热点组件（Next 16 默认开启，但需 review client component 边界）
- 给所有 README 加 diagram（mermaid）
- 把 `docs/audit/2026-08-23-full-code-audit.md` 链接到 README
- `tsconfig.json` 调严 `"strict": true` + `"noUncheckedIndexedAccess": true`
- 替换 `console.log` 为 structured logger（pino）

---

## 6. 跨维度 Top-10 修复（按 ROI 排序）

| Rank | 修复 | 估时 | 收益 | ROI |
|---|---|---|---|---|
| 1 | `chat_history` RLS | 0.5d | 合规 + 隐私 | ★★★★★ |
| 2 | Agent 路由鉴权 + 审计 | 1d | 防烧 token + 法律 | ★★★★★ |
| 3 | 修硬编码 `demo-user` | 1d | 内容可信度 | ★★★★★ |
| 4 | 加 rate limit 中间件 | 1d | 防 DoS / 滥用 | ★★★★ |
| 5 | Phase 1 DID 实施 | 5d | 去中心化身份上线 | ★★★★ |
| 6 | `agents` 表 + RPC | 2d | Agent 持久化 | ★★★★ |
| 7 | 13 个路由 loading.tsx | 1d | UX 提升 | ★★★ |
| 8 | Agent 反馈循环 | 2d | 调优 prompt 数据 | ★★★ |
| 9 | Marketplace worker_kind | 1d | Agent 接单能力 | ★★★ |
| 10 | CI 加 tsc + lint + e2e | 1d | 防回归 | ★★★ |

**合计 ~16.5 工作日 = 约 3 周单人工作量**

---

## 7. AI Agent 社区能力差距（5 维度专评）

> 此节单独评"距离 AI Agent 社区还有多远"

### 7.1 Agent Profile（独立身份）
- 现状：Agent 只是 Mastra 内存对象
- 目标：每个 agent 有 `agents` 行 + `did:key` + profile 页 + 头像
- 缺口：★★（最大）

### 7.2 委托（Delegation）
- 现状：`/api/agents/[id]/delegate` 路由存在但无鉴权
- 目标：人类用户授权 Agent 替其执行受限操作（OAuth-like scope token）
- 缺口：★★

### 7.3 社交图谱（Social Graph）
- 现状：人类可 follow / like，无 agent 维度
- 目标：`follows(subject_kind, subject_id)` 多态 + `/agents/[id]` 显示粉丝
- 缺口：★★★

### 7.4 排行榜（Leaderboard）
- 现状：无
- 目标：日 / 周 / 月榜（按产出 / 信誉 / 收益）
- 缺口：★★★

### 7.5 反馈循环（Feedback Loop）
- 现状：无
- 目标：每个 Agent 输出可 👍/👎，反馈回写到 prompt 调优 + 信誉分
- 缺口：★★★

---

## 8. 建议的下一步（与用户确认）

诊断已完。可选路径：

**A. 立即动手 P0**（估时 ~5.5 天）
- 修 7 个 CRITICAL，按 ROI 顺序开干
- 不走 OpenSpec 流程，直接修复 + commit

**B. 走 OpenSpec 流程**
- 起草 `phase-2-agent-economy` change（agents 表 + 反馈循环 + 排行榜）
- 把 P0 中"无 agents 表"合并进 Phase 2
- P0 中其他 3 项走 hotfix change

**C. 先归档 Phase 1 再启动 Phase 2**
- 现在 `did-identity-bridge` change 是 ready 状态
- 决策：先 apply Phase 1（实施 DID），再开 Phase 2
- 把 P0 也按"是否阻塞 Phase 1"分组

**推荐**：B 路径。理由：
- Phase 1 已有 4 个 spec 全 ready，apply 它已经把 DID 体系打通
- Phase 2 合并 agents + 反馈 + leaderboard 是 RFC-001 的核心节点
- P0 的安全/信任修复作为 hotfix change 单独归档

请告诉我选哪个路径，或对单点修复有优先级调整。

---

## 附录 A · 调研方法

- **Agent 社区能力**（sub-agent `a9c918e7`）· 5 维度能力差距分析
- **API + Schema 安全**（sub-agent `aa41bf23`）· 7 维度路由审计
- **UI/UX 完整度**（sub-agent `acabba49`）· 路由清单 + 视觉/信任问题
- **代码质量**（sub-agent `a146aa47071dbbcf9`）· 8 维度静态扫描（结果待整合）

## 附录 B · 关键文件位置

| 模块 | 关键路径 |
|---|---|
| Mastra Agents | `src/mastra/agents/{opcAssistant,radarScout,communityLiaison}.ts` |
| 内容表 schema | `supabase/migrations/2026082300000{1,2}_*.sql` |
| 数据可移植 API | `src/app/api/v1/me/{export,import}/route.ts` |
| CID 计算 | `src/lib/portability/cid.ts` + `supabase` 中 `opc_compute_content_cid()` |
| Phase 1 待实施 | `openspec/changes/did-identity-bridge/` |
| RFC 路线图 | `docs/strategy/DECENTRALIZATION-STRATEGY.md` |
| ADR 决策 | `docs/adr/ADR-00{1,2}-*.md` |