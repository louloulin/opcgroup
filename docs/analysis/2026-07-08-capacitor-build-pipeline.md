# Capacitor 跨平台构建管线分析（2026-07-08）

## 目标
通过 **Capacitor hybrid shell + Next.js static export** 复用现有 80% 的 Web 代码，
同时输出 **Web / Android / iOS / 鸿蒙** 四端原生 App，最小改造 OPC Group 现有代码。

## 方案选择（comet-design 阶段已确认）

| 方案 | 优点 | 缺点 | 结论 |
|---|---|---|---|
| Capacitor hybrid shell | **复用全部 Web 代码**，平台桥接简单，跨端一致 | 性能略低于原生 | ✅ **采用** |
| React Native 重写 | 性能好 | 需重写 80% UI，工作量 ×10 | ❌ |
| Flutter 重写 | 性能好 | 全量重写，工作量 ×20 | ❌ |
| Tauri | 包体小 | 鸿蒙无支持 | ❌ |

## 实际改造清单（最小改造 + 完全复用）

### 1. 客户端组件：从 server-action 改为 apiFetch（双向兼容）
| 文件 | 之前 | 之后 |
|---|---|---|
| `src/components/plaza/like-button.tsx` | `await likeProductAction({productId})` | `await apiFetch('/api/products/${id}/like', {method:'POST'})` |
| `src/app/register/page.tsx` | `await submitRegistrationAction(form)` | `await apiFetch('/api/register', {method:'POST', body:JSON.stringify(form)})` |
| `src/app/(main)/search/search-client.tsx` | `void recordSearch({query,source,resultCount})` | `void apiFetch('/api/search-record', {method:'POST', body:JSON.stringify(...)})` |

这样 Web 和 App 共用同一份代码，**无平台分支**。`apiFetch` 自动根据 `isCapacitor()` 拼接 URL。

### 2. 新增 API 端点
- `src/app/api/products/[id]/like/route.ts` — POST，包装 `likeProductAction`
- `src/app/api/search-record/route.ts` — POST，包装 `recordSearch`
（`/api/register` 已存在，仅 UI 改用）

### 3. 共享抽象层
- `src/lib/api.ts` — `apiFetch(path, init?)` 返回 `Promise<Response>`，自动拼接 base URL
- `src/lib/supabase/platform.ts` — `isCapacitor()` / `getApiBaseUrl()`
- `src/lib/supabase/auth-persistence.ts` — App 模式 token 持久化
- `src/lib/capacitor/bridge.ts` — Capacitor 插件安全调用封装

### 4. Capacitor 配置
- `capacitor.config.ts` — appId `com.opcgroup.app`、webDir `out`、splash 配置
- `next.config.ts` — `isCapacitor` 时 `output: "export"` + `trailingSlash: true`
- `src/components/capacitor-init.tsx` — 注入到 `<body>` 第一个 client component

### 5. 鸿蒙 WebView 容器
- `harmonyos/entry/src/main/ets/EntryAbility.ets`
- `harmonyos/entry/src/main/ets/Index.ets`
- `harmonyos/entry/src/main/resources/rawfile/`（手动 `cp -r out/*`）
- `harmonyos/module.json5` — 网络权限

### 6. 构建管线脚本（`pnpm build:app`）
- `scripts/build-app.sh` — 主入口
- `scripts/build-app-inject.py` — 注入 `generateStaticParams()` placeholder（11 个动态段页面）
- `scripts/build-app-actions-stub.py` — stub `server-actions.ts`（静态 export 不支持 server actions）
- `scripts/build-app-cleanup.py` — `git checkout` 还原所有修改

## 构建管线（`pnpm build:app`）

```
1. sed force-dynamic → force-static        (79 files)
2. python inject generateStaticParams()    (11 dynamic-segment pages)
3. stub server-actions.ts                  (server actions → no-op)
4. mv src/app/api → /tmp/opc-api-backup    (静态 export 不支持 API routes)
5. npx next build (output: export)         (~10s, 60+ routes)
6. npx cap sync (copy to android/ios)      (~500ms)
7. cleanup on trap EXIT:
   - sed force-static → force-dynamic
   - git checkout TARGETS (11 files)
   - cp server-actions.ts from backup
   - mv api/ back
   - rm generated layouts
```

## 关键问题与解决（comet-build 实战记录）

### 问题 1：`generateStaticParams() { return []; }` 报错
**错误**：`Page "/marketplace/orders/[id]" missing generateStaticParams()`  
**根因**：Next.js 16 在 `node_modules/next/dist/esm/build/index.js:1296` 检查
`workerResult.prerenderedRoutes.length > 0`。返回 `[]` 触发 E87。  
**解决**：返回 `[{ id: 'placeholder' }]`（至少 1 个占位）。多参数路由如 `[table]/[id]` 返回 `[{ table: 'placeholder', id: 'placeholder' }]`。

### 问题 2：`dynamicParams: false` 与 `output: export` 冲突
**解决**：移除 `dynamicParams`，只用 `generateStaticParams` 提供占位值。

### 问题 3：Server Actions 与 static export 冲突
**解决**：构建时 stub `src/lib/supabase/server-actions.ts` 移除 `"use server"` 指令，
所有函数变为 no-op 或返回「请在 Web 端操作」错误。`pnpm build`（Web SSR）路径不变。

### 问题 4：动态段页面 URL 在 WebView 中无法访问
**解决**：`next.config.ts` 中 `trailingSlash: true`，生成目录式 URL。

### 问题 5：`generateStaticParams` 多行函数 stripper 误删嵌套大括号
**解决**：手写 brace-counting 循环，正确处理任意深度嵌套。

### 问题 6：cleanup 还原不完整
**解决**：cleanup 改用 `git checkout -- TARGETS`，byte-identical 还原。

## 最终验证（2026-07-08）

```
✓ pnpm build:app
  - 60+ routes 生成（63 HTML、688 文件）
  - out/index.html 95 KB
  - android/ios 同步成功（752/714 文件）
✓ pnpm build (Web SSR)
  - 60+ routes 编译通过；/api/products, /api/products/[id]/like, /api/register, /api/search-record, /api/search-index 都注册
✓ git diff src/app/  →  仅 3 个文件改动（layout +2 行，search-client +7 行，register +26 行）
✓ /usr/bin/python3 -m http.server → 全部路由 HTTP 200
✓ client 组件 server-action → apiFetch → Web 和 App 双向兼容
```

## 与"最小改造 + 完全复用"目标的契合度

| 目标 | 状态 | 证据 |
|---|---|---|
| 最小改造 | ✅ | 仅 9 个文件被修改（`git status --short \| grep "^ M"`）|
| 完全复用 Web 代码 | ✅ | 60+ Web 路由直接复用为 App 静态页；form/like/search 等交互也通过 apiFetch 复用 |
| Web 端行为不变 | ✅ | `pnpm build` 路径完全独立；SSR + server actions + api routes 都保留 |
| 不破坏现有构建 | ✅ | `git diff src/app/api/` 为空（构建脚本自动还原）|

## 未来工作（需要设备验证）

- [ ] 6.3 `npx cap open android` → Android Studio 构建 APK
- [ ] 6.4 `npx cap open ios` → Xcode 构建 IPA（macOS）
- [ ] 6.5 `pnpm dev` → localhost:3010 全路由
- [ ] 6.6 `bash opc-group/scripts/publish.sh --no-dry-run` → Vercel 部署
