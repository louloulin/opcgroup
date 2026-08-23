## Context

OPC Group 当前是 Next.js 16 App Router 单体应用：60+ RSC/SSR 页面 + 50+ API Routes + Mastra Agents + Supabase。所有页面使用 Tailwind v4 + shadcn/ui + framer-motion，已完整适配移动端响应式。

目标是在不重写任何页面组件的前提下，输出 Android / iOS / 鸿蒙三端 App。核心约束：Mastra Agents 必须在服务端运行（依赖 PG vector、workflows、MCP），Supabase Auth 在 WebView 中 Cookie 不可靠。

## Goals / Non-Goals

**Goals:**
- Web 端 SSR 行为完全不变（`pnpm dev` / `pnpm build` / `publish.sh` 照旧）
- 新增 `pnpm build:app` 一次构建输出三端 App 壳
- API Server 独立部署（现有 Vercel deploy 即可），App 端通过公网 URL 访问
- Auth 双模式：Web Cookie / App Bearer Token，共享同一 Supabase session
- 复用 100% 页面组件、UI 库、动画、样式

**Non-Goals:**
- 不上架 App Store / Google Play
- 不实现原生页面（仅 WebView 容器）
- 不动 Mastra Agents、Supabase schema、数据库迁移
- 不添加原生模块（相机、GPS、蓝牙）

## Decisions

### Decision 1: Capacitor vs Tauri vs React Native

| 方案 | 复用度 | 鸿蒙支持 | 改造量 | Mastra 兼容 |
|------|--------|----------|--------|-------------|
| Capacitor | 95% | ✅ WebView | ~250 行 | ✅ API Server 独立 |
| Tauri v2 | 95% | ❌ 不支持 | ~300 行 | ❌ Rust 后端冲突 |
| React Native | 30% | ❌ | 全部重写 | ✅ 独立后端 |

**选择 Capacitor**。唯一同时满足四端 + 最小改造的方案。

### Decision 2: Static Export vs SSR Proxy

Next.js `output: "export"` 将所有页面编译为纯静态 HTML/JS/CSS。App 端 WebView 直接加载这些静态文件，API 调用通过 `fetch()` 指向独立 API Server。

**替代方案**：保持 SSR，App 端 WebView 指向 Vercel URL。问题：需要网络，无法离线首屏，且国内访问 Vercel 不稳定。

**选择 Static Export**：离线首屏可用，API 调用可配置国内 CDN 或 opcquan.com。

### Decision 3: Auth — Cookie vs Token

`@supabase/ssr` 在 WebView 中 Cookie 不可靠（Android WebView 默认不共享 Cookie、iOS WKWebView Cookie 同步有延迟）。

**方案**：App 端使用 `createClient()` (无 ssr) + `setSession()` 手动管理 token。登录后从 `supabase.auth.getSession()` 获取 `access_token` + `refresh_token`，存储到 `localStorage`（Capacitor Preferences 插件可选加固）。

Web 端保持不变：`createServerClient()` + Cookie。

实现：在 `src/lib/supabase/client.ts` 中通过环境变量 `NEXT_PUBLIC_APP_PLATFORM` 切换模式。

### Decision 4: API Base URL

App 端不能使用相对路径 `/api/*`（static export 没有 API routes）。所有 `fetch()` 调用统一走 `NEXT_PUBLIC_API_BASE_URL`：

```ts
// src/lib/api.ts (新增)
export const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "";

export async function apiFetch(path: string, init?: RequestInit) {
  return fetch(`${API_BASE}${path}`, init);
}
```

现有页面中的 `fetch(\`http://127.0.0.1:\${port}/api/...\`)` 模式改为统一使用 `apiFetch()`。

### Decision 5: 鸿蒙 WebView 壳

鸿蒙 NEXT 支持 WebView 组件。创建 `harmonyos/` 目录，包含最小 ArkTS 项目：
- `EntryAbility.ets`：主入口，加载 `index.html`
- `WebView` 组件加载本地静态文件（assets 目录）
- `capacitor.config.ts` 中注册 `harmonyos` 平台

Capacitor 官方未原生支持鸿蒙，需要手动维护 WebView 容器（~50 行 ArkTS）。

## Risks / Trade-offs

- **[R] WebView 性能不如原生**：OPC Group 是内容型应用（社区笔记、资讯、广场），非游戏/视频，WebView 性能足够。framer-motion 动画在 WebView 中流畅度可接受
- **[R] 鸿蒙 WebView 兼容性未知**：需要真机实测。→ Mitigation：先用 DevEco Studio 模拟器验证，再真机
- **[R] Static Export 不支持 ISR/SSR**：`output: "export"` 后 `/api/*` routes 不可用，`revalidatePath` 等不可用。→ Mitigation：API Server 独立部署，前端纯客户端渲染
- **[R] Auth Token 存储安全性**：localStorage 易受 XSS。→ Mitigation：Capacitor Preferences 插件加密存储（后续可选升级）

## Migration Plan

1. **Phase 1 · 构建管道**：新增 `build:app` script + Capacitor 依赖，不影响现有 Web 构建
2. **Phase 2 · Auth 适配**：`NEXT_PUBLIC_APP_PLATFORM` 环境变量 + token 模式
3. **Phase 3 · API 统一**：`apiFetch()` 替换直接 `fetch()`
4. **Phase 4 · 三端壳**：Android / iOS 生成 + 鸿蒙 WebView 手动创建
5. **Phase 5 · 验证**：各平台构建 + 安装 + 基本功能冒烟

回滚：删除 `capacitor.config.ts`、`android/`、`ios/`、`harmonyos/` 目录，移除 `build:app` script，恢复 `NEXT_PUBLIC_APP_PLATFORM` 条件分支即可。Web 端零影响。

## Open Questions

1. 鸿蒙 WebView 对 ES2020+ 语法（可选链 `?.`、空值合并 `??`）兼容性？→ 需实测
2. API Server 部署在 Vercel 还是 opcquan.com？→ App 端建议 opcquan.com（国内访问更快）
3. 推送通知是否需要 Phase 1 就接入？→ 建议 Phase 2 独立 change
