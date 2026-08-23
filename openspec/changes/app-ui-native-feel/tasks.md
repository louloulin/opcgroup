## Phase 1: Capacitor 插件扩展

- [x] 1.1 安装 `@capacitor/haptics` 和 `@capacitor/share`
- [x] 1.2 在 `bridge.ts` 中添加 `hapticsImpact()`、`hapticsSelection()`、`nativeShare()` 函数
- [x] 1.3 验证 Web 模式下插件调用为 no-op（不影响 Web SSR）

## Phase 2: 页面交互增强

- [x] 2.1 创建 `PageTransition` 组件（CSS slide-up/fade/slide-right）
- [x] 2.2 创建 `PullToRefresh` 组件（touch events + 触觉反馈）
- [x] 2.3 创建 `SkeletonCard` 和 `SkeletonGrid` 加载占位

## Phase 3: 原生底部 TabBar

- [x] 3.1 创建 `AppTabBar` 组件（5 个 tab：首页/资讯/广场/雷达/同城）
- [x] 3.2 创建 `ConditionalAppTabBar`（仅 App 模式显示）
- [x] 3.3 集成到主 layout.tsx

## Phase 4: 构建验证

- [x] 4.1 `pnpm build` Web SSR 构建成功，无新增错误
- [x] 4.2 验证 Capacitor 静态导出构建管道不受影响（scripts/build-app.sh）
