## Why

运维/admin 在 `/admin/models` 切换或新增默认 LLM provider / api-key 时,效果应该**对生产环境的 chat UI 和 cron 批处理实时生效**,而不需要 redeploy 或重启服务。当前链路里 Mastra agents 在模块顶层用 `resolveMastraModelFromEnv()` 设定了一个 sync fallback `model`,但真实调用路径(`mastra.getAgentById` → `withDynamicModel` → `resolveMastraModel` async DB→env resolver)已经走 DB 解析;**这条链路没有 e2e 测试、没有文档,加上一处误导性的代码注释,运维可能误判为"改 key 不会生效"**,导致真正的 key 切换被拖到 Vercel env 改动 + 重新部署。

## What Changes

- 文档化 admin 配 api-key → Mastra agent 实时生效的端到端路径(代码 + 操作步骤 + 验证方法)
- 增加 e2e 测试: `scripts/verify-mastra-model.ts` 已经存在,新增 Playwright 端到端覆盖:
  1. 浏览器登录 admin
  2. 在 `/admin/models` 修改默认 provider
  3. 调用 `/api/chat` 一次,验证 chat 路由实际使用新模型(provider 通过 `agent_runs.llm_provider` / 日志 / 模型 header 验证)
- 修复 `src/mastra/agents/opc-discovery-agent.ts:38` 和 `opc-chat-agent.ts:41` 的 `model: resolveMastraModelFromEnv()` 误导注释, 改为 "fallback only — runtime override happens in src/mastra/index.ts via withDynamicModel(getAgentById)"
- `src/mastra/index.ts:82` 的 `getAgentSync()` 补 JSDoc 显式说明"sync only, no DB lookup"
- 添加 admin 切换模型后**无需 redeploy** 的 evidence 到 `docs/ARCHITECTURE.md` 的"AI Models"段落
- **非破坏性**: 不改任何运行时行为,只补文档/测试/注释

## Capabilities

### New Capabilities
- `mastra-model-runtime-override`: 描述 admin 在 `/admin/models` 切换默认 LLM 后,生产环境的 Mastra agents(chat + discovery)通过 DB→env resolver 实时获取新 api-key 的契约;要求有 e2e 覆盖

### Modified Capabilities
- (无现有 spec 需要修改)

## Impact

- **代码**: 仅补 JSDoc 注释,不改 `src/mastra/agents/*-agent.ts` 的 `model: ...` 表达式
- **测试**: 新增 `tests/e2e/admin-switch-model.spec.ts` (Playwright)
- **文档**: `docs/ARCHITECTURE.md` 加段落;`scripts/verify-mastra-model.ts` 加 `--json` 报告模式
- **依赖**: 复用现有 Playwright + Supabase + Vercel 部署,无新增依赖
- **风险**: 低,仅是测试 + 文档,不影响运行时
- **回滚**: 单个 commit 即可回滚,无 schema/data 影响
