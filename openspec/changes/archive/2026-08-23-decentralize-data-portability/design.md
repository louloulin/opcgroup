## Context

OPC Group 当前是单一 Supabase 中心化平台：

- 7 张内容表用 `TEXT/UUID` 主键，跨节点无法识别同一份内容
- 身份仅 `auth.users` 邮箱，用户无法导出 / 携带数据
- AI Agent 共用 service-role key，越权风险大
- 无联邦节点、无内容寻址、无审计可观察

战略背景见 [RFC-001 Decentralized OPC Community](../docs/rfc/RFC-001-decentralized-opc-community.md) 与 [DECENTRALIZATION-STRATEGY.md](../docs/strategy/DECENTRALIZATION-STRATEGY.md)。本 change 是 6 个 Phase 中的 Phase 0，是后续 5 个 Phase（DID 身份 / Agent 身份 / IPFS / 联邦 / 治理）的基座。

## Goals / Non-Goals

**Goals:**
- 7 张内容表加 `content_cid TEXT` + `ipfs_uri TEXT` + `node_id TEXT NOT NULL DEFAULT 'opc-main'`，触发器自动算 CID
- 新增 `GET /api/v1/me/export` 端点，返回签名 zip（含个人全部内容）
- 新增 `POST /api/v1/me/import` 端点，验签后写回
- fingerprint 升级：登录用户派生自 `user_id`，未登录保留旧 IP+UA
- 用户在 profile 页有导出/导入按钮

**Non-Goals:**
- 不引入 IPFS pinning（Phase 3）
- 不接入 DID（Phase 1）
- 不引入联邦节点（Phase 4）
- 不迁移 Agent 到独立密钥（Phase 2）
- 不替换现有 RLS（保持不变）

## Decisions

### 1. CID 算法：纯 SHA-256 → CIDv1 占位

**决策**: 用纯 SHA-256 + multibase base32 + CIDv1 版本号生成确定性 CID；不调用 IPFS daemon。

**理由**:
- Phase 0 不需要 IPFS 在线，CID 计算可离线纯函数完成
- 与 IPFS 兼容：上传 IPFS 后同一份内容的 CIDv1 哈希一致
- 测试简单，不需要 stub daemon

**备选**:
- 直接 IPFS 上传生成 CID：需要 IPFS 在线，Phase 0 工时翻倍
- 用 SHA-256 hex：不符合 CID 标准，未来 Phase 3 接入 IPFS 需重算

### 2. zip 格式 + HMAC 签名

**决策**: zip 内含 `manifest.json`（schema version + node_id + 用户主键 hash + 签名时间戳）+ 多个 `*.json` 文件（articles / sources / likes / follows / comments）+ `signature.txt`（HMAC-SHA256 with service-role key）。

**理由**:
- zip 是最通用格式，任何工具都能解
- manifest 决定 schema 版本，未来 schema 演化可向后兼容
- HMAC 签名防伪造；service-role key 仅服务端使用，导出由用户触发

**备选**:
- 加密 zip：用户可能忘记密码；HMAC 已足够防中间人
- JSONL：增量更新友好但全量导出 zip 更便携

### 3. 导入策略：仅写回用户自己的内容，不冲撞原作者

**决策**: 导入时检查每条数据的 `created_by = current_user_id()`，不匹配则跳过；冲突时按 `updated_at` 后写胜。

**理由**: 用户跨节点迁移场景最常见；不应该改写别人的内容
**备选**: 全部覆盖：破坏原内容；导入即冲突解决：Phase 0 工时太大

### 4. fingerprint 升级：登录优先

**决策**: `fingerprint()` 优先用 `user_id`（来自 `auth.uid()`），未登录保留 IP+UA 路径。

**理由**:
- 登录用户的 fingerprint 跨设备/跨网络稳定
- 现有 IP+UA 路径对未登录用户（匿名投票、临时统计）继续工作
- 不破坏现有 fingerprint 引用

**风险**: 旧 fingerprint 引用将与新 fingerprint 不一致 → 在 migration 中加触发器：旧表用 user_id 重新派生 fingerprint 并更新引用

### 5. 触发器粒度：仅 7 张内容表，不动 likes / follows

**决策**: CID 触发器仅对有 `body` / `description` / `content` 文本列的内容表生效；`likes` / `follows` 行为表不加 CID。

**理由**:
- likes 是行为日志（谁点赞了哪条），不是内容本身
- 跨节点合并 likes 时用 `user_id + target_id + created_at` 即可去重

## Risks / Trade-offs

- [schema 迁移阻塞] → 新增 migration 文件用 `20260823` 前缀，不重写历史迁移
- [fingerprint 不一致] → 一次性回填 + 触发器双重保险；likes/comments 旧 fingerprint 引用在回填窗口内可能短暂失配
- [zip 太大] → 单用户导出通常 <10MB；超过 100MB 分卷（v2 处理）
- [导入验签失败] → 返回 401 + 详细错误，引导用户重新导出
- [CID 触发器性能] → 触发器在 INSERT/UPDATE 时同步执行；对现有 <10k 行的小表无感
- [service-role key 泄露] → HMAC 仅用于导出签名，不参与导入；导入不要求验 service-role key 而是用用户 session 验证归属

## Open Questions

- 导出 zip 是否需要加密（用户密码）？Phase 0 暂不做，Phase 1 DID 上线后引入
- 跨节点合并策略：当前 Phase 0 仅做单节点导出 / 导入；跨节点合并是 Phase 4
- 旧 fingerprint 数据是否需要保留 N 天？暂不清理，保留供回滚

## Validation Plan

1. `pnpm build` / `pnpm lint` / `pnpm tsc --noEmit` 全过
2. 现有 `pnpm test` 全过
3. 新增 CID 纯函数单测：相同输入 → 相同 CID；不同输入 → 不同 CID
4. 手动 Playwright：登录 → 导出 → 导入 → 数据等价
5. 手动 Supabase Studio：插入新文章 → 自动写入 content_cid