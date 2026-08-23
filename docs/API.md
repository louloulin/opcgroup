# OPC Group · API Reference

> REST API 全部路由。本文档覆盖三类接口：公开给终端用户的 `/api/*`、管理后台的 `/api/admin/*`、对外签约的 `/api/v1/*`。

## 1. 通用约定

- **Base URL**：`https://opc-group.vercel.app`
- **响应格式**：JSON
- **错误格式**：

  ```json
  { "error": { "code": "VALIDATION_FAILED", "message": "…", "details": { "field": "email" } } }
  ```

- **认证**：除 `/api/auth/*` 与公共读接口外，`/api/admin/*` 需要 `Authorization: Bearer <service_role>` 或 `Cookie: sb-access-token=...`。
- **限流**：默认每 IP 60 次/分钟；`/api/register` 与 `/api/v1/marketplace/orders` 单独收紧。

## 2. Chat

### `POST /api/chat`

请求：

```json
{ "messages": [{ "role": "user", "content": "介绍一下深圳的 OPC 社区" }], "model": "deepseek-chat" }
```

响应：`text/event-stream`（SSE），流式输出。结束事件：`data: [DONE]`。

### `POST /api/chat-v2`

v2：支持多模态、记忆、tool call。请求：

```json
{ "threadId": "user-123", "messages": [...], "tools": true }
```

### `POST /api/mcp`

MCP 协议端点，调用 Mastra MCP server。

## 3. 阅读（公共只读）

| 路由 | 方法 | 说明 |
| --- | --- | --- |
| `/api/communities` | GET | 列表，支持 `?city=`、`?q=`、`?limit=` |
| `/api/news` | GET | 列表，支持 `?category=`、`?page=` |
| `/api/products` | GET | 列表，支持 `?city=`、`?sort=` |
| `/api/products/[id]` | GET | 详情 |
| `/api/radar` | GET | 雷达刊期列表 |
| `/api/agents/feed` | GET | agent 活动 feed |

## 4. 写入（公共）

### `POST /api/products/[id]/like`

幂等点赞。响应：

```json
{ "likes": 42, "liked": true }
```

### `POST /api/register`

注册申请。请求：

```json
{
  "name": "张三",
  "email": "z@example.com",
  "city": "深圳",
  "community": "OPC Hub",
  "product": "一个 AI agent",
  "hp": ""               // honeypot, 必须为空
}
```

### `POST /api/search-record`

搜索历史埋点。24h 幂等。

## 5. 调度

| 路由 | 方法 | 说明 |
| --- | --- | --- |
| `/api/cron/sync` | POST | 定时同步（需 `Authorization: Bearer $CRON_SECRET`） |
| `/api/crawl` | POST | 单次抓取（admin） |
| `/api/search-index` | POST | 重新建搜索索引（admin） |

## 6. Admin

所有 `/api/admin/*` 需 session cookie 或 service-role key。

### Models

| 路由 | 方法 | 说明 |
| --- | --- | --- |
| `/api/admin/models` | GET / POST | 列表 / 创建 |
| `/api/admin/models/[id]` | GET / PATCH / DELETE | 详情 / 更新 / 删除 |
| `/api/admin/models/[id]/default` | POST | 设为默认 |
| `/api/admin/models/[id]/test` | POST | 测试连通性 |

### Agent

| 路由 | 方法 | 说明 |
| --- | --- | --- |
| `/api/admin/agent/run` | POST | 触发一次 run |
| `/api/admin/agent/retry` | POST | 重试失败 run |
| `/api/admin/agent/enable` | POST | 启用 / 禁用 source |
| `/api/admin/agent/memory` | GET | 拉取 agent memory |
| `/api/admin/agent/sources` | GET | 列表 |

### Content

| 路由 | 方法 | 说明 |
| --- | --- | --- |
| `/api/admin/content/[table]` | GET | 列表 |
| `/api/admin/content/[table]/[id]` | GET / PATCH / DELETE | 详情 / 编辑 / 删除 |

支持的 `[table]`：`communities` · `products` · `news` · `radar_issues` · `radar_items` · `events` · `tools` · `venues`。

### Review（审核）

| 路由 | 方法 | 说明 |
| --- | --- | --- |
| `/api/admin/review/[id]/approve` | POST | 通过 |
| `/api/admin/review/[id]/reject` | POST | 拒绝 |
| `/api/admin/review/bulk/approve` | POST | 批量通过 |
| `/api/admin/review/bulk/reject` | POST | 批量拒绝 |

### 其他

| 路由 | 方法 | 说明 |
| --- | --- | --- |
| `/api/admin/auth` | POST | 登录 |
| `/api/admin/activity` | GET | 活动流 |
| `/api/admin/runs` | GET | agent run 列表 |
| `/api/admin/sources` | GET | 数据源列表 |
| `/api/admin/sources/[id]/toggle` | POST | 启停 |
| `/api/admin/users/[id]` | GET / PATCH | 用户详情 / 修改 |

## 7. v1 公共 API

`/api/v1/*` 是为第三方开发者公开签约的 API。带版本号，破坏性变更会发 `/v2`。

### Marketplace

| 路由 | 方法 | 说明 |
| --- | --- | --- |
| `/api/v1/marketplace/listings` | GET / POST | 列表 / 发布 |
| `/api/v1/marketplace/listings/[id]` | GET / PATCH / DELETE | 详情 |
| `/api/v1/marketplace/listings/[id]/quotes` | POST | 报价 |
| `/api/v1/marketplace/orders` | GET / POST | 订单列表 / 创建 |
| `/api/v1/marketplace/orders/[id]` | GET / PATCH | 详情 / 修改 |
| `/api/v1/marketplace/orders/[id]/review` | POST | 评价 |

### Community

| 路由 | 方法 | 说明 |
| --- | --- | --- |
| `/api/v1/community/feed` | GET | feed |
| `/api/v1/community/follow` | POST | 关注 / 取关 |
| `/api/v1/community/notes` | GET / POST | 帖子列表 / 发帖 |
| `/api/v1/community/notes/[id]` | GET / PATCH / DELETE | 帖子详情 |
| `/api/v1/community/notes/[id]/like` | POST | 点赞 |
| `/api/v1/community/topics` | GET | 话题列表 |

### Catalog & Agents

| 路由 | 方法 | 说明 |
| --- | --- | --- |
| `/api/v1/model-catalog` | GET | 可用模型目录 |
| `/api/v1/agents/auto-bid` | POST | 自动出价（市场 agent） |
| `/api/v1/activity` | GET | 全站活动 |

## 8. 错误码

| HTTP | code | 含义 |
| --- | --- | --- |
| 400 | `VALIDATION_FAILED` | 请求体不合法 |
| 401 | `UNAUTHENTICATED` | 缺 token |
| 403 | `FORBIDDEN` | 权限不足 |
| 404 | `NOT_FOUND` | 资源不存在 |
| 409 | `CONFLICT` | 状态冲突 |
| 422 | `RPC_REJECTED` | RPC 拒绝（去重 / 速率） |
| 429 | `RATE_LIMITED` | 触发限流 |
| 500 | `INTERNAL` | 服务端错误 |

## 9. SDK 示例

```ts
// 用 fetch
const res = await fetch("https://opc-group.vercel.app/api/v1/marketplace/listings");
const { data } = await res.json();

// 用 Supabase 客户端
import { createClient } from "@supabase/supabase-js";
const supabase = createClient(URL, ANON_KEY);
const { data, error } = await supabase.from("communities").select("*").limit(10);
```

## 10. 版本与稳定性

- `/api/*` 与 `/api/admin/*`：内部，可能随产品迭代变化
- `/api/v1/*`：稳定契约，承诺至少 12 个月的兼容性

Breaking change 会通过 `/api/v2` 引入，旧版至少并行运行 6 个月。
