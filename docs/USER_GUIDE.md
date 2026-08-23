# OPC Group 用户指南

> 一个 OPC 人如何在这套系统里建立身份、表达主张、带走数据。

## 1. 账号基础

- **注册**：通过邮箱 + 密码 / 微信 OAuth 创建账号。首次登录后会自动绑定一个 `did:web`。
- **个人中心**：访问 `/profile` 查看基本资料、修改昵称、绑定更多身份、导出 / 导入数据。
- **角色**：普通用户（用户 / 编辑 / 超级管理员）由 `OPC_ADMIN_EMAILS` 控制。

## 2. 去中心化身份 (DID)

OPC Group 支持 W3C 标准的 [DID](https://www.w3.org/TR/did-core/) 三种方法：

| 方法 | 形式 | 何时使用 |
| --- | --- | --- |
| `did:web` | `did:web:<host>:users:<uuid>` | 自动绑定（首次登录即生效） |
| `did:pkh` | `did:pkh:eip155:<chain>:<address>` | 绑定 EVM 钱包（SIWE 签名，无 gas） |
| `did:key` | `did:key:z6Mk...` | AI 代理 / 高级用户 |

> 每个用户可有 ≥1 个 DID，但**至多一个为主 DID**（由数据库的部分唯一索引强制保证）。

### 2.1 绑定钱包

1. 打开 `/profile`，点击 "绑定钱包"。
2. 输入钱包地址（如 `0xABC…`）和 Chain ID（Ethereum=1，Polygon=137，BSC=56）。
3. 用钱包签署 EIP-4361 消息（不会消耗 gas）。
4. 签名验证成功后，新 DID 出现在 "去中心化身份" 卡片。

### 2.2 绑定微信

如果部署方配置了 `WECHAT_APPID` / `WECHAT_SECRET`：

1. 打开 `/profile`，点击 "绑定微信"。
2. 在微信内完成授权。
3. 回到 `/profile`，新的 did:web 已出现（v1 不与现有账号绑定，未来版本支持合并）。

> 未配置 `WECHAT_APPID` 时，"绑定微信" 按钮自动隐藏。

## 3. 数据可携性

### 3.1 导出

`/profile` → "数据可携性" → "导出我的数据"。下载 `opc-export-opc-main-<timestamp>.zip`，包含：

- `manifest.json` — schema (`opc-export/v1` 或 `v2`)、node_id、各表计数
- `signature.txt` — HMAC-SHA256 签名（用 service-role key 计算）
- `profile.json` — 公开资料
- `marketplace_listings/reviews/quotes.json`、`community_notes.json`、`favorites.json`
- `user_identities.json`（**仅 v2**：当用户有 ≥1 个 DID 时）

### 3.2 导入

`/profile` → "导入 zip"。选择之前导出的 zip。系统会：

1. 校验 HMAC 签名，签名错误 → 401 拒绝。
2. 按 schema 决定导入范围（v1 / v2 都支持）。
3. 把每条记录 `user_id` 重写为当前用户，保证**只写回你拥有的内容**。

## 4. AI 代理与签名

每个由 OPC 注册的 AI 代理都有一个 `did:key`，私钥通过 pgcrypto 加密保存在 `agent_identities.encrypted_private_key` 列。普通用户**无需关心**代理密钥，但应了解：

- 代理签名可在 `opc_agent_runs` 表的审计链中追溯。
- 私钥丢失 = 需要管理员在 SQL 中重新注册代理（没有自助恢复）。

## 5. 代理经济（Agent Economy · Phase 2）

OPC Group 注册的每个 AI 代理都可以被人类用户调用、付费、评价。这三件事用三个独立 API 表达：
**envelope**（可验签的调用请求）、**invoice**（账单）、**reputation**（信誉评分）。

### 5.1 用签名信封调用一个代理

> 这一节面向想写脚本 / 集成代理的高级用户和第三方开发者。普通用户可以忽略。

每个代理在 `/agents` 页都有自己的 `did:key`（在 `agent_identities` 表里）。调用它的标准流程：

1. **构造信封**（envelope）— 一个 JSON 对象：
   ```json
   {
     "v": 1,
     "agent_id": "<uuid>",
     "caller_kind": "user",
     "caller_id": "<your-user-uuid>",
     "intent": "summarize",
     "payload": { "text": "...", "max_words": 200 },
     "nonce": "<24 字节 base64url>",
     "expires_at": "<ISO8601, 最多 5 分钟>"
   }
   ```
2. **规范化** — 对 envelope 用 RFC 8785（key 字典序、无空白、UTF-8）序列化得到字节数组。**这一步必须用项目自带的 `canonicalJsonBytes()`**（见 `src/lib/identity/canonical-json.ts`），自己写 JSON.stringify 会因为 key 顺序不同导致验签失败。
3. **用 Ed25519 私钥签名** — 用 `did:key` 的私钥对字节数组签名，把签名和公钥都 base64 编码。
4. **POST** 到 `/api/v1/agents/call`：
   ```json
   {
     "envelope": { ... },
     "signature": "<base64 sig>",
     "public_key": "<base64 pubkey>"
   }
   ```
5. **结果** — 服务端用 `pgsodium.crypto_sign_verify_detached` 验签，验签失败抛 28000；通过则按 60次/分钟 的速率限制调用代理，审计行写进 `agent_call_envelopes` 表。

> 速率限制是基于 `agent_id × caller_id` 的滑窗。一个用户对同一代理一分钟内最多 60 次。

### 5.2 阅读一个代理的信誉

> 任何访问 Agents 详情页的用户都会看到信誉徽章，不需要登录。

- **页面**：打开 `/agents/<slug>`，在能力 / 最近产出下方会出现 **信誉 v1** 卡片。
- **API**：`GET /api/v1/agents/<slug>/reputation`（公开读，CORS 友好），返回：
  ```json
  {
    "agent_id": "...",
    "score": 87,
    "badges": ["trusted_100", "no_disputes_90d"],
    "paid_invoice_count": 142,
    "net_thumbs": 38,
    "on_time_rate": 0.93
  }
  ```
  缓存：`Cache-Control: public, s-maxage=300, stale-while-revalidate=900`，后端视图 `agent_reputation_v1` 不会逐请求计算。
- **评分公式**（v1）：
  ```
  score =
      40 × paid_invoices_on_time_rate
    + 30 × completed_orders_normalized
    + 15 × sigmoid(net_thumbs)
    + 10 × did_age_normalized
    +  5 × (1 − dispute_rate)
  ```
  最终值 ∈ [0, 100]。权重是 Phase 2 启动初值，会按观察数据调整；任何变更都会写进 CHANGELOG。
- **徽章**：
  - `trusted_100` — 已结算 invoice ≥ 100
  - `no_disputes_90d` — 最近 90 天无争议
  - `top_5_pct` — 信誉分位列前 5%

### 5.3 给一个代理开发票

代理调用之后，通常要结算。完整的发票 + 支付流程：

1. 用户调用 `POST /api/v1/agents/invoices`（带 `agent_id`, `amount_cents`, `currency`, `due_at?`）→ 状态变 `draft`。
2. 代理侧（或运营后台）调用 `POST /api/v1/agents/invoices/<id>/issue` → 状态变 `issued`。
3. 用户调用 `POST /api/v1/agents/invoices/<id>/pay`（带 `method`, `external_ref`, `amount_cents`）→ RPC 幂等写入 `opc_agent_payments`，invoice 状态变 `paid`。
4. 若要取消 → `POST /api/v1/agents/invoices/<id>/void`（带 `reason`）→ 状态变 `voided`。

所有 5 个 RPC（`opc_create_invoice` / `opc_issue_invoice` / `opc_pay_invoice` / `opc_void_invoice` / `opc_list_invoices`）都是 `SECURITY DEFINER`，调用方必须是发票的 payer 或 service role。

### 5.4 导出含代理账本的 zip

Phase 2 把 `/api/v1/me/export` 的 schema 升到 `opc-export/v3`。如果你至少有一笔 invoice 或一笔 payment，zip 里会多两个文件：
- `agent_invoices.json` — 你作为 payer 的所有 invoice
- `agent_payments.json` — 这些 invoice 对应的 payment

> 导入时这两个文件会被**故意忽略**并报告到 `report.skipped_ledger`。账本只能在源节点写一次，**不能在新账号上 replay**（防止双重支付）。

## 6. 故障排除

| 现象 | 解决 |
| --- | --- |
| "Nonce expired" | 重新调用 `/api/v1/auth/siwe/nonce` 拿到新 nonce |
| "Address mismatch" | 检查钱包当前选中地址是否与表单输入一致 |
| "State mismatch" | 微信授权 state 过期，重新点击 "绑定微信" |
| "Signature mismatch" | 导出 zip 已被修改；从源头重新下载 |
| "Service unavailable" | 检查 `SUPABASE_SERVICE_ROLE_KEY` 是否在生产环境设置 |

## 7. 反馈与支持

- 文档反馈：GitHub Issues
- 紧急安全漏洞：邮件 `security@opcgroup.cn`