# Capability: model-edit-page

## Purpose

让 admin 在 `/admin/models` 列表中点击"编辑"进入 `/admin/models/[id]/edit`，在独立 prefilled 表单里修改任意 AI 模型的 `provider / model_name / base_url / api_key / max_tokens / temperature / enabled`，保存后立即对 Mastra agent 与 orchestrator 生效，并可在保存前点"测试连接"验证 API key 有效性。

## ADDED Requirements

### Requirement: 编辑入口

`/admin/models` 列表每一行MUST包含一个"编辑"按钮，链接到 `/admin/models/[id]/edit`（其中 `id` 是该行 `ai_models.id`）。

#### Scenario: 列表显示编辑按钮

- **WHEN** admin 访问 `/admin/models` 并查看任意 `ai_models` 行
- **THEN** 该行右侧按钮组必须包含一个"编辑"按钮
- **AND** 该按钮的 `href` 必须等于 `/admin/models/{该行 id}/edit`

### Requirement: 字段预填

`/admin/models/[id]/edit` MUST预填以下字段：`label / provider / model_name / base_url / max_tokens / temperature / enabled`。

`api_key` 字段 MUST NOT 预填明文，而是以 placeholder `当前: sk-…****3F2a` 的形式显示掩码；admin 留空表示不修改该字段（提交时不进入 PATCH payload）。

#### Scenario: 编辑页打开时所有字段已预填

- **WHEN** admin 访问 `/admin/models/{id}/edit` 且 `ai_models` 中该行存在
- **THEN** `label` / `provider` / `model_name` / `base_url` / `max_tokens` / `temperature` / `enabled` 控件必须显示当前行的值
- **AND** `api_key` 控件值必须为空字符串
- **AND** `api_key` 控件的 `placeholder` 必须为 `当前: <前4>…<后4>` 形式（或占位符提示当 api_key 是 `__set_*` 占位符时）

#### Scenario: 预填不破坏 api_key

- **WHEN** admin 在编辑页仅修改 `label` 然后点"保存修改"
- **THEN** 提交到 `PATCH /api/admin/models/{id}` 的 payload 不应包含 `api_key` 字段
- **AND** 数据库中 `ai_models.api_key` 列必须保持与编辑前完全一致

### Requirement: 保存即生效

点击"保存修改"按钮后，表单MUST调用 `PATCH /api/admin/models/[id]` 提交所有非空字段，成功后跳回 `/admin/models` 并刷新。

#### Scenario: 正常保存跳回列表

- **WHEN** admin 修改 `label` 后点"保存修改"
- **THEN** `PATCH /api/admin/models/{id}` 必须收到 `{label, ...}` payload 并返回 `ok=true`
- **AND** 浏览器必须跳转到 `/admin/models`
- **AND** 列表中该行必须显示新 `label`

#### Scenario: 保存失败显示错误

- **WHEN** admin 提交保存但服务端返回非 2xx
- **THEN** 表单必须显示 `error` 文本，且不跳转
- **AND** 用户可继续修改并重试

### Requirement: 测试连接

编辑页MUST包含"测试连接"按钮，点击后调用 `POST /api/admin/models/[id]/test`，展示 ok / error 气泡。

如果 admin 在编辑页输入了新的 `api_key`，点击"测试连接"会先 PATCH 落库新 key 再调测试端点（避免用旧 key 测试假象成功）。

#### Scenario: 新 key 有效

- **WHEN** admin 在 api_key 框输入有效 key 然后点"测试连接"
- **THEN** 系统先 PATCH 该 key 到 `ai_models.api_key`
- **AND** 然后 POST `/api/admin/models/{id}/test`
- **AND** 页面显示绿色 ok 气泡，含 `model` + `duration_ms` 字段
- **AND** `ai_models.last_used_at` 被更新，`last_error` 被清空

#### Scenario: 新 key 无效

- **WHEN** admin 在 api_key 框输入无效串（如 `sk-invalid-xxxx`）然后点"测试连接"
- **THEN** PATCH 落库新 key
- **AND** 测试端点返回 502 + `error` 文本
- **AND** 页面显示红色 error 气泡，含 provider 错误信息
- **AND** `ai_models.last_error` 被更新，列表页 `/admin/models` 显示红条最近错误

#### Scenario: 未改 key 时不重复 PATCH

- **WHEN** admin api_key 框留空（即保留原 key）然后点"测试连接"
- **THEN** 系统不向 PATCH 端点发送新 key
- **AND** 直接 POST 测试端点，用数据库中现有 key 验证

### Requirement: 不破坏 is_default

编辑表单提交时MUST NOT 修改 `is_default` 字段；切换默认模型MUST使用列表页的"设为默认"按钮。

#### Scenario: 编辑不影响默认状态

- **WHEN** 当前默认模型是 A，admin 在 B 的编辑页保存任何字段
- **THEN** `ai_models[A].is_default` 必须仍为 `true`
- **AND** `ai_models[B].is_default` 必须仍为 `false`
- **AND** 数据库中恰好有且仅有一行 `is_default=true`

### Requirement: 404 处理

如果访问的模型 id 在数据库中不存在，编辑页MUST调用 `notFound()` 渲染 Next.js 的 404 页面，而不是抛出未捕获异常。

#### Scenario: 不存在的 id

- **WHEN** admin 访问 `/admin/models/{不存在的UUID}/edit`
- **THEN** 页面必须渲染 Next.js 默认 404 页面
- **AND** 不应返回 5xx 错误
