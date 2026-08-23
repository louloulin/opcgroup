## Why

OPC Group 当前是纯 Web 应用（Next.js SSR），但目标用户群需要 Android / iOS / 鸿蒙三端原生 App 体验。重写为 React Native 或 Flutter 意味着丢弃 60+ 页面、50+ shadcn/ui 组件、Mastra Agent 层的全部已有投资。需要一种最小改造方式，在保持 Web 完整能力的同时，输出三端 App。

## What Changes

- 新增 Next.js `output: "export"` 构建模式，从 SSR 导出纯静态 SPA（不影响现有 `pnpm dev` SSR 开发模式）
- 安装 Capacitor (`@capacitor/core` + `@capacitor/cli`) 作为混合壳运行时
- 新增 `capacitor.config.ts`，配置 Android / iOS / 鸿蒙三平台
- Auth 适配：App 端从 Cookie-based 改为 Bearer Token（`@supabase/ssr` cookie 在 WebView 中不可靠），Web 端不变
- API 调用统一通过环境变量 `NEXT_PUBLIC_API_BASE_URL`，App 端指向独立部署的 API Server，Web 端保持同源
- 新增 `pnpm build:app` 脚本：static export → cap sync
- 可选 Capacitor 插件：Splash Screen、Status Bar、Push Notifications
- **BREAKING**: 无。Web 端 SSR 行为完全不变，`pnpm dev` / `pnpm build` / `publish.sh` 照旧

## Capabilities

### New Capabilities

- `capacitor-build-pipeline`: Next.js static export + Capacitor sync 构建管道，输出 Web 静态文件 + Android/iOS/鸿蒙壳项目
- `cross-platform-auth`: Auth 层适配，Web 保持 Cookie，App 切换为 Bearer Token，共享同一 Supabase session
- `harmonyos-webview-shell`: 鸿蒙 ArkTS WebView 容器，加载 static export 产物
- `capacitor-plugin-bridge`: Capacitor 插件桥接层（Splash Screen、Status Bar、Push Notifications 可选接入）

### Modified Capabilities

<!-- 无已有 spec 被修改 —— 所有改动是新增构建配置，不影响现有页面/Auth/API 的 spec 级行为 -->

## Impact

- **构建配置**: `next.config.ts`（新增 `output: "export"` 条件）、`package.json`（新增 scripts + 依赖）
- **Auth**: `src/lib/supabase/server.ts`、`src/lib/supabase/client.ts`（新增 token 模式分支）
- **API 调用**: 全站 `fetch()` 统一走 `NEXT_PUBLIC_API_BASE_URL` 前缀（~5 个文件）
- **新增文件**: `capacitor.config.ts`、`src/lib/capacitor/`（插件桥接）、`harmonyos/`（鸿蒙 WebView 壳）
- **依赖新增**: `@capacitor/core`、`@capacitor/cli`、`@capacitor/android`、`@capacitor/ios`、`@capacitor/splash-screen`（可选）
- **不修改**: 所有页面组件、Mastra agents、Supabase schema、Tailwind/shadcn/ui 配置
