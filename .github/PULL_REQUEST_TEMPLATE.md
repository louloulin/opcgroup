<!--
感谢贡献 OPC Group！请按本模板填写，缺少必要信息的 PR 会被请求补充。
-->

## 关联 Issue

<!-- 关联的 GitHub Issue / Discussion，例如 Fixes #123, Relates to #456 -->

Closes #

## 变更摘要

<!-- 用 1-3 句话说明 *改了什么* 和 *为什么改* -->

## 变更类型

<!-- 多选 -->

- [ ] Bug fix（不影响现有功能的修复）
- [ ] New feature（不破坏现有功能的新增）
- [ ] Breaking change（影响现有 API / DB schema / UI 行为）
- [ ] Documentation only
- [ ] Refactor（无功能变化）
- [ ] Performance
- [ ] Tests
- [ ] Build / CI / Tooling
- [ ] Mobile (Capacitor shell)

## 影响范围

<!-- 列出所有受影响的关键文件 / 模块 -->

- [ ] `src/lib/...`
- [ ] `src/app/...`
- [ ] `src/components/...`
- [ ] `src/mastra/...`
- [ ] `supabase/migrations/...`
- [ ] `docs/...`
- [ ] `android/` / `ios/` / `harmonyos/`

## 检查清单

- [ ] 我从 `feat/new-ui` 拉了 `feature/YYYYMMDD/<slug>` 分支
- [ ] commit message 遵循 Conventional Commits
- [ ] `pnpm tsc --noEmit` 通过
- [ ] `pnpm build` 通过
- [ ] `node --test tests/*.test.mjs` 通过
- [ ] 新增 / 修改的功能附 smoke 测试
- [ ] 数据库迁移按 `YYYYMMDDNNNNXX_name.sql` 命名
- [ ] API 改动同步更新 [docs/API.md](docs/API.md)
- [ ] 重大变更附 OpenSpec 链接
- [ ] 无未跟踪的 `admin-*.png` / `.codegraph/` / `supabase/.temp/`

## UI 改动

<!-- 仅当 PR 影响 UI 时填写 -->

- [ ] 桌面浏览器（1280×800）
- [ ] 移动浏览器（375×812）
- [ ] 暗色模式
- [ ] Capacitor 移动端

截图 / 录屏：

<!-- 拖入图片或粘贴链接 -->

## 数据库迁移

<!-- 仅当 PR 修改 supabase/migrations/ 时填写 -->

- [ ] 迁移文件已编号
- [ ] 在本地 `pnpm db:reset` 验证通过
- [ ] 已跑 `pnpm db:types` 同步类型
- [ ] 与现有 RLS 兼容

## API 改动

<!-- 仅当 PR 修改 src/app/api/ 时填写 -->

- [ ] 新增 / 修改的路由：
  - `GET/POST/PATCH/DELETE /api/...`
- [ ] 错误码符合 [docs/API.md §8](docs/API.md#错误码)
- [ ] 鉴权要求已说明
- [ ] 不破坏 `/api/v1/*` 兼容性

## 备注

<!-- 其他 reviewer 需知的信息 -->
