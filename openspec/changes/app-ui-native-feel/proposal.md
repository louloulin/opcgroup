## Why

当前 App 在 WebView 中运行良好，但缺乏原生 App 的交互质感：页面切换无动画、无下拉刷新、无手势滑动、无触觉反馈。要达到"顶级交互 UI 效果"，需要在现有 Capacitor 架构上增强前端交互层。

## What Changes

- 页面过渡动画（framer-motion 共享元素 + 滑动过渡）
- 底部 TabBar 手势滑动切换（swiper）
- 下拉刷新（Pull-to-Refresh）
- 触觉反馈（Haptic Feedback）
- 骨架屏预加载优化
- 原生分享集成

## Impact

- `layout.tsx` — 页面过渡动画包装
- `components/navigation/` — 新增底部 TabBar + 手势
- 各页面 — 骨架屏预加载
- `lib/capacitor/bridge.ts` — 新增 Haptics/Share 插件
