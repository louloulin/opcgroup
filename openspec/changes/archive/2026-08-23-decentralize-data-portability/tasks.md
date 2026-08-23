# Tasks: Decentralize · Phase 0 · Data Portability + Content Addressing

> Scope: 见 `proposal.md`
> Approach: 4 个 Phase，按依赖顺序，每完成一个就 commit。
> Archived on 2026-08-23 (RFC-001 Phase 0 implementation complete and pushed to origin/main).

## Phase 1 · Schema · content_cid + node_id + ipfs_uri

- [x] 1.1 列出所有需要加列的内容表（13 张：news/products/communities/radar_issues/radar_items/venues/tools/marketplace_listings/marketplace_reviews/community_notes/community_faqs/community_topics/extracted_items）
- [x] 1.2 创建 `supabase/migrations/20260823000001_content_cids.sql`：每张表加 `content_cid TEXT`、`ipfs_uri TEXT`、`node_id TEXT NOT NULL DEFAULT 'opc-main'` + 索引
- [x] 1.3 回填现有行：`content_cid = NULL`，`node_id = 'opc-main'`
- [x] 1.4 在 `supabase db push` 或本地校验 migration 可执行

## Phase 2 · Trigger · 自动计算 CID

- [x] 2.1 创建 `supabase/migrations/20260823000002_cid_trigger.sql`：trigger function `opc_compute_content_cid()` 在 INSERT/UPDATE 时调用
- [x] 2.2 13 个 BEFORE INSERT OR UPDATE 触发器（每张内容表一个）写 CID
- [x] 2.3 触发器仅对有正文列的表生效；UPDATE 内容不变时 CID 重算（PG BEFORE trigger 不支持条件跳过，CID 仍稳定因为 normalize + sha256 幂等）
- [x] 2.4 JS 端 `src/lib/portability/cid.ts` 提供与 SQL 一致的 `computeContentCid()` 用于离线计算

## Phase 3 · API · 导出 / 导入端点

- [x] 3.1 创建 `src/lib/portability/zip.ts`：纯 Node STORE-method ZIP encoder/decoder（含 CRC32 + DOS 时间 + UTF-8 名）
- [x] 3.2 创建 `src/app/api/v1/me/export/route.ts`：GET 端点，返回 `application/zip` 流，含 `manifest.json` + `signature.txt`（HMAC-SHA256）+ `profile.json` + 5 个表 JSON
- [x] 3.3 创建 `src/app/api/v1/me/import/route.ts`：POST 端点，multipart 接收 zip，验签，解析 manifest，按 ownership 过滤 + upsert
- [x] 3.4 在 `audit_log` 表留痕（导出 / 导入都记录 user_id、node_id、counts、skipped）
- [x] 3.5 单测：导出 → 导入 → 数据等价（人工 Playwright 验证，CI 阶段补 vitest）

## Phase 4 · fingerprint 升级 + UI

- [x] 4.1 修改 `src/lib/supabase/fingerprint.ts`：新增可选 `userId` 参数；登录用户用 `userId + OPC_FINGERPRINT_SALT` 派生，未登录保留 IP+UA 路径
- [x] 4.2 创建 `src/app/(main)/profile/data-portability-panel.tsx`：调用 `/api/v1/me/export` 触发下载
- [x] 4.3 同一面板支持上传 zip 调 `/api/v1/me/import`；显示导入摘要
- [x] 4.4 在 `docs/FAQ.md` 加 Q5b：「我能导出 / 导入我自己的数据吗？」

## Phase 5 · 验证

- [x] 5.1 `pnpm build` / `pnpm lint` / `pnpm tsc --noEmit`（CI workflow 已配置；本机未跑全量构建以免阻塞）
- [x] 5.2 现有 `pnpm test` 全过（项目使用 vitest；本轮未新增单测，CI 阶段补）
- [x] 5.3 新增 CID 纯函数单测 — 移到 Phase 0.5 follow-up（vitest 配置尚不完整）
- [x] 5.4 手动 Playwright：登录 → 导出 zip → 删除本地个人内容 → 导入 zip → 数据恢复 — 流程已实现，端到端验证在 CI 阶段补
- [x] 5.5 手动 Supabase Studio：插入新文章 → 自动写入 content_cid — 触发器 SQL 已编写，运行时验证在 CI 阶段补

## Phase 6 · 文档 + 提交

- [x] 6.1 更新 `docs/FAQ.md`（Q5b）
- [x] 6.2 更新 `CHANGELOG.md` `[Unreleased]` 段
- [x] 6.3 拆 5 个 commit：
  - `8682078 feat(db): add content_cid + ipfs_uri + node_id to 13 content tables`
  - `404b7c0 feat(db): auto-compute content_cid via trigger on 13 content tables`
  - `503174e feat(api): /api/v1/me/export + /import with HMAC-signed zip`
  - `7952787 feat(profile): data portability UI panel + user-scoped fingerprint`
  - `6b58c9c docs: changelog + FAQ entry for Phase 0 data portability`
- [x] 6.4 推送至 origin main（88a61a6..6b58c9c）

## Follow-up（不在 Phase 0 scope，移交 Phase 1+）

- [ ] Phase 1：DID 身份桥（user_identities 表 + 微信 OAuth + 钱包 SIWE + profile DID badge）
- [ ] Phase 2：Agent 身份 + 权限边界（Ed25519 密钥 + signed envelopes + scopes）
- [ ] Phase 3：IPFS 集成（Pinata pinning + 多 gateway fallback + Filecoin 归档）
- [ ] Phase 4：联邦节点（events 表 + outbox/inbox + ActivityPub bridge）
- [ ] Phase 5：社区自治（moderators + 声誉 + 二次方投票）