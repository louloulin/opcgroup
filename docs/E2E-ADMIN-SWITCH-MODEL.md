# E2E: 在 /admin/models 切换默认模型并验证生效

> 关联：OpenSpec change `mastra-admin-key-runtime`，任务 2.2。
> 目的：手动验证「在 `/admin/models` 修改默认模型 → 下一次 `/api/chat` 调用即采用新模型」，无需重新部署。

## 1. 前置条件

- 已部署或本地启动 opc-group（`pnpm dev` 或 Vercel preview）。
- `.env.local` / `.env.prod` 已配置：
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`（或旧名 `NEXT_PUBLIC_SUPABASE_ANON_KEY`）
  - `SUPABASE_SERVICE_ROLE_KEY`
- 至少有一个管理员账号可以登录 `/login`。
- 至少一个有效的 LLM 提供商 API Key（DeepSeek / OpenAI / 兼容供应商）。

## 2. 步骤

1. 浏览器打开 `/login`，使用管理员账号登录。
2. 进入 `/admin/models`。
3. 新建（或编辑现有）一条记录：
   - `provider`：例如 `deepseek`
   - `model_name`：例如 `deepseek-chat`
   - `base_url`：例如 `https://api.deepseek.com/v1`
   - `api_key`：粘贴真实 Key
   - 勾选 `enabled` 与 `is_default`
4. 保存。后台会把同表其它行的 `is_default` 置为 `false`，仅保留当前行为默认。
5. 打开 `/chat` 或 `/admin/agent`（任一会走 `/api/chat` 的入口），随便发一条消息。
6. 该消息背后的 Agent 调用应使用步骤 3 中刚配置的 provider。

## 3. 如何验证「确实」用了新模型

目前响应头 **未** 输出 `X-LLM-Provider`，请通过 **DB 写入** 验证：

```sql
-- Supabase SQL editor 或 psql
select id, agent_id, llm_provider, llm_model, created_at
from agent_runs
order by created_at desc
limit 5;
```

预期：最新一行的 `llm_provider` / `llm_model` 与步骤 3 配置一致。

可选脚本验证（不实际调用 LLM，仅验证 resolver 链路）：

```bash
cd opc-group
pnpm exec tsx scripts/verify-mastra-model.ts --json
```

`ok: true` 即表示 DB → resolver → env fallback 整条链路正常。

## 4. 回滚

在 `/admin/models` 把刚才那条记录的 `is_default` 取消，或把 `enabled` 关闭。
下一次 `/api/chat` 调用即恢复使用 env 中的默认 provider。

## 5. 已知限制

- 同步入口 `getAgentSync()` 不会查 DB，仅返回 env fallback；生产 chat / cron 路径都走异步 `getAgent()`，不受影响。
- 切换在「下一次」请求生效；正在进行的流式响应不会中断切换。
- 未提供 Playwright 自动化脚本（任务 2.3 已 deferred），如需 CI 化可参考本文步骤实现。
