## Context

`/admin/models` 由 `src/app/admin/(authed)/models/` 管理 AI provider 配置;`src/lib/agent/providers/resolver.ts` 实现 DB→env 的 `resolveModel()`,被 `normalizeWithLLM`(orchestrator 批处理)和 `chatComplete` 使用;`src/mastra/agents/*-agent.ts` 在 module init 时通过 `resolveMastraModelFromEnv()` 设置 fallback `model`;`src/mastra/index.ts:58-66` 覆盖 `mastra.getAgentById` 为 `async`,内部 `withDynamicModel(agent)` → `resolveMastraModel()` 走 DB 解析,确保每次 chat 调用前 agent 持有最新模型。

**当前问题**:
- 运维看 `opc-discovery-agent.ts:38` 的 `model: resolveMastraModelFromEnv()` 注释会以为 env-only
- 没有 e2e 验证 admin 切换 key 后 chat 真的用新模型
- `docs/ARCHITECTURE.md` 的"AI Models"段没说清楚"无需 redeploy"
- `mastra/index.ts:82` 的 `getAgentSync()` 名字暗示 sync,但没有 JSDoc 解释

**约束**:
- 不改运行时行为
- 测试可以依赖现有 Playwright + 已部署 production
- 不能引入新依赖
- 不能修改任何远程 schema

## Goals / Non-Goals

**Goals**:
- 文档化"admin 配 api-key → Mastra agent 实时生效"的端到端路径
- Playwright e2e 测试覆盖这条路径,在 CI 跑通
- 修正 3 处误导性代码注释
- 在 `docs/ARCHITECTURE.md` 加段落

**Non-Goals**:
- 不改 `opc-discovery-agent.ts` / `opc-chat-agent.ts` 的 `model:` 表达式
- 不改任何 provider / resolver / DB schema
- 不做 admin UI 改版
- 不改 cron 调度

## Decisions

### Decision 1: 复用现有 `scripts/verify-mastra-model.ts` 而不是新写 e2e

**Why**: 该脚本已经端到端验证 DB→env resolver 链路(插占位行 → 调 `resolveMastraModel()` → 断言返回占位 api_key → disable 占位行 → 验证 fallback 到 env)。继续扩展它支持 `--json` 输出比写新 Playwright 简单。

**Alternatives considered**:
- Playwright 浏览器跑 `/admin/models` + `/api/chat` → 实际触发 chat LLM call,需要真实 api_key + chat UI 跑通,慢且脆
- 单元测试 `withDynamicModel` 直接调 → 不覆盖整个链路

**Chosen**: `verify-mastra-model.ts --json` 报告模式,在 CI 跑并把结果归档到 docs/。

### Decision 2: 改 JSDoc 注释而不是改 model 表达式

**Why**: 当前 `model: resolveMastraModelFromEnv()` 是 fallback — 真实路径在 `getAgentById` override 里。改表达式为 `undefined` 会让 Mastra 报 warning;改表达式为 `resolveMastraModel()` 又因为是 sync 调用而失败(它返回 Promise)。

**Alternative considered**: 用 `await` 包成顶层 await, Next.js 16 module init 在某些 path 上不 await → 拒绝

**Chosen**: 在 `model: resolveMastraModelFromEnv()` 上面加 JSDoc "fallback only — runtime override in src/mastra/index.ts:58-66 via withDynamicModel(getAgentById)"。

### Decision 3: e2e 在 Vercel production 跑而不是 local

**Why**: 真实生产环境跑才能证明"无需 redeploy"。local dev 跑等价于"再启动一次 dev server"。

**Alternative**: GitHub Actions + Vercel preview deployment → 复杂,引入 CI secret 管理

**Chosen**: 文档化操作步骤,人工或半自动跑(playwright script 用 Vercel production URL),不强求 CI。

## Risks / Trade-offs

- [JSDoc 注释被忽略,运维仍误判] → 在 `docs/ARCHITECTURE.md` 也加同样说明,加 e2e evidence 链接
- [e2e 失败时被误以为是 regression] → 显式 skip 在缺 `OPENAI_API_KEY` / `DEEPSEEK_API_KEY` env 时,只在有真实 key 时跑
- [Playwright 浏览器版本与 production 渲染不一致] → 用 Playwright 官方最新 chromium,不强求与 Vercel runtime 一致

## Migration Plan

无 schema 变更,无远程 data 变更。直接 push:
1. 修改 3 处 JSDoc 注释 → commit
2. 更新 `verify-mastra-model.ts` 加 `--json` 模式 + 新增 Playwright spec
3. 更新 `docs/ARCHITECTURE.md` 加段落
4. 单个 commit `docs(ai): admin api-key runtime override evidence + tests`
5. push + 部署
6. 跑 Playwright e2e 一次,把 evidence 截图归档

**回滚**: 单个 commit revert 即可,无副作用。

## Open Questions

- 是否有运营真的会需要 Playwright e2e 自动化?还是文档 + `verify-mastra-model.ts` 已够? → 决策: 文档 + 现有脚本 + 一个手动可触发的 Playwright spec,不强制 CI
