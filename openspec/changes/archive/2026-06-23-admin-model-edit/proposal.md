## Why

当前 `/admin/models` 页面只支持新增 AI 模型，不支持编辑已有模型的 api_key。数据库中 10 条记录全是 `__set_DEEPSEEK_API_KEY__` 占位符，导致 Mastra agent 的 `resolveMastraModel()` 和 orchestrator 的 `normalizeWithLLM()` 每次都回退到 env vars（env 也未配置），最终走 `normalizeRuleBased` 兜底。AI Agent 数据采集管线完全没用上 LLM，数据标题/摘要质量停留在原始截断水平。

## What Changes

- 新增 `/admin/models/[id]/edit` 独立编辑页面，预填当前模型所有字段（provider、model_name、base_url、api_key、max_tokens、temperature、is_default、enabled）
- 编辑表单内嵌"测试连接"按钮，保存前可验证 API key 有效性
- 复用现有 `PATCH /api/admin/models/[id]` 端点（已支持更新 api_key）
- 模型列表页每条记录增加"编辑"入口按钮

## Capabilities

### New Capabilities

- `model-edit-page`: 管理员可在 admin UI 中编辑已有 AI 模型的配置（含 api_key），编辑后即时生效于 Mastra agent 和 orchestrator 的 LLM normalize 流程

### Modified Capabilities

<!-- 无现有 spec 需要修改 -->

## Impact

- 新增文件：`src/app/admin/(authed)/models/[id]/edit/page.tsx`、`src/app/admin/(authed)/models/[id]/edit/form.tsx`
- 修改文件：`src/app/admin/(authed)/models/page.tsx`（增加编辑按钮）
- API：复用 `PATCH /api/admin/models/[id]`、`POST /api/admin/models/[id]/test`
- 不影响：数据源配置、orchestrator、cron、前端公开页
