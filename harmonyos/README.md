# OPC Group HarmonyOS Shell

鸿蒙 WebView 容器，加载 Next.js static export 产物。

## 构建流程

1. 先构建 static export:
   ```bash
   pnpm build:app
   ```

2. 复制产物到鸿蒙 rawfile:
   ```bash
   cp -r out/* harmonyos/entry/src/main/resources/rawfile/
   ```

3. 用 DevEco Studio 打开 `harmonyos/` 目录，构建 HAP。

## 注意事项

- 鸿蒙 WebView 需要 `ohos.permission.INTERNET` 权限（已在 module.json5 声明）
- API 请求走 `NEXT_PUBLIC_API_BASE_URL`（需在构建时设置为公网 URL）
- Capacitor 官方未原生支持鸿蒙，此容器为手动维护
