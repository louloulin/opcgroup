# Tasks: Decentralize · Phase 0 · Data Portability + Content Addressing

> Scope: 见 `proposal.md`
> Approach: 4 个 Phase，按依赖顺序，每完成一个就 commit。

## Phase 1 · Schema · content_cid + node_id + ipfs_uri

- [ ] 1.1 列出所有需要加列的内容表（`articles`, `sources`, `products`, `topics`, `comments`, `likes`, `follows`）
- [ ] 1.2 创建 `supabase/migrations/20260823_content_cids.sql`：每张表加 `content_cid TEXT`、`ipfs_uri TEXT`、`node_id TEXT NOT NULL DEFAULT 'opc-main'` + 索引
- [ ] 1.3 回填现有行：`content_cid = NULL`（后续触发器重算），`node_id = 'opc-main'`
- [ ] 1.4 在 `supabase db push` 或本地校验 migration 可执行

## Phase 2 · Trigger · 自动计算 CID

- [ ] 2.1 创建 `src/lib/portability/cid.ts`（SHA-256 → base32 → CIDv1 字符串，封装成纯函数 + 单测）
- [ ] 2.2 创建 `supabase/migrations/20260823_cid_trigger.sql`：trigger function `compute_content_cid()` 在 INSERT/UPDATE 时调用
- [ ] 2.3 触发器仅对有 `body` / `description` / `content` 列的表生效；幂等（UPDATE 内容不变不重写 CID）
- [ ] 2.4 在新表上跑一次 INSERT/UPDATE，验证 CID 自动写

## Phase 3 · API · 导出 / 导入端点

- [ ] 3.1 创建 `src/lib/portability/zip.ts`：用 `archiver`（zip 生成）+ `yauzl` 或 `unzipper`（解析）
- [ ] 3.2 创建 `src/app/api/v1/me/export/route.ts`：GET 端点，返回 `application/zip` 流，包含 `manifest.json`（schema version + node_id + 用户主键 hash）+ 个人内容 JSON 文件 + 一个 `signature.txt`（HMAC with service-role key）
- [ ] 3.3 创建 `src/app/api/v1/me/import/route.ts`：POST 端点，multipart/form-data 接收 zip，验签，解析 manifest，按用户 ID 写回个人数据
- [ ] 3.4 在 `audit_log` 表留痕（导出 / 导入都记录 user_id、node_id、ipfs_cid 列表、时间戳）
- [ ] 3.5 单测：导出 → 导入 → 数据等价

## Phase 4 · fingerprint 升级 + UI

- [ ] 4.1 修改 `src/lib/supabase/fingerprint.ts`：优先用 `user_id`（登录用户）或 `did`（v1 用户）；未登录用户保留旧 IP+UA 路径
- [ ] 4.2 创建 `src/app/(main)/profile/export-button.tsx`：调用 `/api/v1/me/export` 触发下载
- [ ] 4.3 创建 `src/app/(main)/profile/import-button.tsx`：调用 `/api/v1/me/import` 上传 zip
- [ ] 4.4 在 `docs/FAQ.md` 加 Q&A：「如何导出 / 导入我的数据？」

## Phase 5 · 验证

- [ ] 5.1 `pnpm build` 成功
- [ ] 5.2 `pnpm lint` 无新增 error
- [ ] 5.3 `pnpm tsc --noEmit` 通过
- [ ] 5.4 `pnpm test` 现有测试全过；新增 zip/CID 单测
- [ ] 5.5 手动：用 Playwright 登录 → 导出 zip → 删除本地个人内容 → 导入 zip → 数据恢复

## Phase 6 · 文档 + 提交

- [ ] 6.1 更新 `docs/USER_GUIDE.md`（如不存在则新建）+ `docs/FAQ.md`
- [ ] 6.2 更新 `CHANGELOG.md` `[Unreleased]` 段
- [ ] 6.3 分 4 个 commit：
  - `feat(db): content_cid + node_id + ipfs_uri columns`
  - `feat(db): auto CID trigger on content tables`
  - `feat(api): /api/v1/me/export + /import endpoints`
  - `feat(profile): export/import UI + fingerprint upgrade`