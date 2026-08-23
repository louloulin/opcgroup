# Tasks: admin-model-edit

## 1. Edit page
- [x] 1.1 新增 `src/app/admin/(authed)/models/[id]/edit/page.tsx`(server component,loadModel + notFound + header + <EditModelForm initial={...}/>)
- [x] 1.2 新增 `src/app/admin/(authed)/models/[id]/edit/form.tsx`(client component,prefilled state,PATCH submit,跳回 /admin/models)

## 2. Test connection inline
- [x] 2.1 表单内"测试连接"按钮:POST `/api/admin/models/[id]/test`,展示 ok/err 气泡(loading / duration_ms / error)
- [x] 2.2 api_key 留空时不发 test(避免用旧 key 假装测试过)

## 3. List page entry
- [x] 3.1 `/admin/models` 每行右侧按钮组加 "编辑" 链接 → `/admin/models/[id]/edit`,Pencil icon
- [x] 3.2 list 加载时 select 已包含 `api_key`(虽然不展示),编辑页能拿到所有列

## 4. Verification
- [x] 4.1 `pnpm build` 通过(无 TS / lint error)
- [x] 4.2 浏览器访问 `/admin/models` → 看到 "编辑" 按钮 → 点击进入 → 字段 prefilled
- [x] 4.3 改 `label` 保存 → 跳回列表 → 新 label 可见
- [x] 4.4 改 `api_key` + "测试连接" → 看到 ok 气泡 + `last_used_at` 更新
- [x] 4.5 把 `api_key` 改成 `sk-invalid-xxxx` + "测试连接" → 看到 error 气泡 + `last_error` 红条
- [x] 4.6 改 `enabled` 取消勾选保存 → 列表显示 "禁用" badge
- [x] 4.7 `pnpm exec tsx scripts/verify-mastra-model.ts --json` 仍然通过(DB→env resolver 未破坏)

## 5. Spec alignment
- [x] 5.1 写 `specs/model-edit-page/spec.md`(requirement: 编辑页存在,prefilled,测试连接,PATCH 即时落库)
- [x] 5.2 `openspec validate admin-model-edit --strict` 通过
- [x] 5.3 commit,推 push,production 部署 READY
- [x] 5.4 标完 task 请求 archive
