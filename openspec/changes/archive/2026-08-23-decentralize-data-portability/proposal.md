## Why

OPC Group 当前是单一 Supabase 中心化平台：身份仅 `auth.users` 邮箱、内容用 TEXT/UUID 主键、用户无法导出数据、AI Agent 共用 service-role。这与 [RFC-001](../docs/rfc/RFC-001-decentralized-opc-community.md) 提出的「数据可携 + 内容可寻址 + 节点可联邦」三个底线目标矛盾。

本 change 是 RFC-001 路线图 6 个 Phase 中的 **Phase 0**，也是 6 个阶段里工时最小、风险最低、用户可见价值最高的「开胃菜」：

- 用户**今天**就应该能拿到自己的数据，而不是等到 v2
- 内容**今天**就应该有 CID，能在备份节点识别同一份
- 为后续 5 个 Phase（DID 身份 / Agent 身份 / IPFS / 联邦 / 治理）打底，没有 content_cid 后续都做不了

## What Changes

- **数据可携**：新增 `GET /api/v1/me/export`，返回签名 zip（含 articles / sources / likes / follows / comments 等）
- **内容寻址**：7 张内容表全部加 `content_cid TEXT`、`ipfs_uri TEXT`、`node_id TEXT NOT NULL DEFAULT 'opc-main'` 三列
- **CID 自动计算**：触发器在 INSERT/UPDATE 时标准化正文 → SHA-256 → CIDv1 写入
- **fingerprint 升级**：当前 fingerprint 派生自 IP + UA，跨网络不稳定；改为派生自 user_id 或 did，跨节点稳定
- **数据导入**：新增 `POST /api/v1/me/import`，接收 zip → 写回个人内容（仅写回用户自己创建过的；不冲撞原作者）
- **审计可观察**：导出 / 导入在 `audit_log` 留痕

## Impact

新增：

- `supabase/migrations/20260823_content_cids.sql` — 7 表加列 + 索引
- `supabase/migrations/20260823_cid_trigger.sql` — 触发器函数
- `src/app/api/v1/me/export/route.ts` — 导出端点
- `src/app/api/v1/me/import/route.ts` — 导入端点
- `src/lib/portability/cid.ts` — CIDv1 计算工具（ipfs-only-dag-pb 或 SHA-256 占位）
- `src/lib/portability/zip.ts` — zip 生成 / 解析
- `src/app/(main)/profile/export-button.tsx` — 用户导出按钮

修改：

- `src/lib/supabase/fingerprint.ts` — 加入 user_id / did 派生分支
- 7 张内容表的所有 `INSERT/UPDATE` 不变，触发器自动写 CID
- `docs/USER_GUIDE.md`（如存在）或 `docs/FAQ.md` — 加导出/导入说明

**不动**：现有 RLS 策略、API 路由签名、AI Agent 调用方式。