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

## 5. 故障排除

| 现象 | 解决 |
| --- | --- |
| "Nonce expired" | 重新调用 `/api/v1/auth/siwe/nonce` 拿到新 nonce |
| "Address mismatch" | 检查钱包当前选中地址是否与表单输入一致 |
| "State mismatch" | 微信授权 state 过期，重新点击 "绑定微信" |
| "Signature mismatch" | 导出 zip 已被修改；从源头重新下载 |
| "Service unavailable" | 检查 `SUPABASE_SERVICE_ROLE_KEY` 是否在生产环境设置 |

## 6. 反馈与支持

- 文档反馈：GitHub Issues
- 紧急安全漏洞：邮件 `security@opcgroup.cn`