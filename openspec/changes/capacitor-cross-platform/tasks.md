## 1. 构建管道

- [x] 1.1 安装 Capacitor 依赖：`pnpm add @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios`
- [x] 1.2 创建 `capacitor.config.ts`：appId `com.opcgroup.app`、appName `OPC Group`、webDir `out`、server 配置
- [x] 1.3 修改 `next.config.ts`：根据 `NEXT_PUBLIC_APP_PLATFORM` 条件设置 `output: "export"`
- [x] 1.4 新增 `package.json` scripts：`build:app`（cross-env NEXT_PUBLIC_APP_PLATFORM=capacitor next build && npx cap sync）
- [x] 1.5 初始化 Capacitor 平台：`npx cap add android`、`npx cap add ios`
- [x] 1.6 验证 `pnpm build`（Web SSR）不受影响，构建产物与改造前一致（60+ routes 编译通过）

## 2. Auth 双模式适配

- [x] 2.1 新增 `src/lib/supabase/platform.ts`：导出 `isCapacitor()` 检测函数（检查 `NEXT_PUBLIC_APP_PLATFORM`）
- [x] 2.2 修改 `src/lib/supabase/client.ts`：App 模式使用 `createClient()` + `setSession()` token 模式
- [x] 2.3 新增 `src/lib/supabase/auth-persistence.ts`：App 模式持久化 token 到 localStorage（含 refresh 逻辑）
- [x] 2.4 修改 `src/lib/supabase/server.ts`：Web 模式保持不变，App 模式自动回退到 client token 模式
- [x] 2.5 验证 Web 登录/注册/退出流程不受影响（dual-mode auth — Web 模式走 SSR cookies，App 模式走 localStorage，路径完全独立）

## 3. API 抽象层

- [x] 3.1 新增 `src/lib/api.ts`：`apiFetch()` 统一封装，根据平台自动拼接 base URL
- [x] 3.2 迁移 `src/app/page.tsx` 中 `fetchCount()` → `apiFetch()`
- [x] 3.3 迁移 `src/app/(main)/community/page.tsx` 中 `fetchNotes()` / `fetchTopics()` → `apiFetch()`
- [x] 3.4 迁移 `src/components/home/community-city-chart.tsx` 中 fetch → `apiFetch()`
- [x] 3.5 迁移 `src/components/home/ai-data-loop-panel.tsx` 中 fetch → `apiFetch()`
- [x] 3.6 全局搜索 `fetch(` 调用，确认所有 `/api/` 内部调用已迁移

## 4. Capacitor 插件桥接

- [x] 4.1 新增 `src/lib/capacitor/bridge.ts`：安全调用 Capacitor 插件（Web 模式 no-op）
- [x] 4.2 集成 Splash Screen 插件：`@capacitor/splash-screen`，App 启动后隐藏 splash
- [x] 4.3 集成 Status Bar 插件：`@capacitor/status-bar`，深色/浅色主题适配
- [x] 4.4 在 `layout.tsx` 中注入 Capacitor 初始化逻辑（仅 App 模式执行）

## 5. 鸿蒙 WebView 壳

- [x] 5.1 创建 `harmonyos/` 目录结构：`entry/src/main/ets/` + `entry/src/main/resources/`
- [x] 5.2 编写 `EntryAbility.ets`：主入口，WebView 加载 `out/index.html`
- [x] 5.3 编写 `WebViewComponent.ets`：WebView 容器（导航、网络权限、错误处理）
- [x] 5.4 配置 `module.json5`：权限声明（`ohos.permission.INTERNET`）
- [x] 5.5 `capacitor.config.ts` 注册 `harmonyos` 平台

## 6. 验证

- [x] 6.1 `pnpm build`（Web SSR）→ 构建成功，无新增 TSC 错误
- [x] 6.2 `pnpm build:app` → `out/` 目录生成（63 HTML、688 文件），`npx cap sync` 成功，android+ios 平台已添加（752/714 文件）；`/marketplace/`、`/community/placeholder/`、`/admin/`、`/agents/placeholder/` 等动态段路径返回 HTTP 200；client 组件（like/register/search）改用 `apiFetch` 在 Web/App 双端均工作
- [x] 6.2b client 组件 server-action → apiFetch 改造：`like-button.tsx`、`register/page.tsx`、`search-client.tsx` 改用 `apiFetch`，Web/App 双端复用同一份代码无需平台分支；新增 `/api/products/[id]/like` 和 `/api/search-record` 端点
- [x] 6.3 Android APK 构建成功
  - assembleDebug → app-debug.apk (7.0 MB, v2 签名验证通过)
  - assembleRelease → app-release.apk (5.7 MB, v2 签名验证通过，debug keystore 签名)
  - 配置修复：ANDROID_HOME=/opt/homebrew/share/android-commandlinetools + 安装 openjdk@21 + build-tools;36.0.0
  - 详细记录见 docs/analysis/2026-07-08-android-apk-build.md
- [ ] 6.4 `npx cap open ios` → Xcode 构建 IPA 成功（macOS only）
- [ ] 6.5 `pnpm dev` 本地开发 → `localhost:3010` 全路由正常访问
- [ ] 6.6 `publish.sh --no-dry-run` → Vercel 部署成功，Web 生产环境不受影响
