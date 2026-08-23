/**
 * OPC Group 主页面 — WebView 加载 static export 产物。
 *
 * 加载 out/index.html（需在构建前将 out/ 目录复制到
 * harmonyos/entry/src/main/resources/rawfile/）。
 */

import { webview } from '@kit.ArkWeb';
import { router } from '@kit.ArkUI';

@Entry
@Component
struct Index {
  controller: webview.WebviewController = new webview.WebviewController();

  build() {
    Column() {
      Web({ src: $rawfile('index.html'), controller: this.controller })
        .domStorageAccess(true)
        .javaScriptAccess(true)
        .onlineImageAccess(true)
        .fileAccess(true)
        .mixedMode(MixedMode.All)
        .onPageBegin(() => {
          // Page loading started
        })
        .onPageEnd(() => {
          // Page loaded — hide native splash here if needed
        })
        .onErrorReceive((event) => {
          if (event) {
            console.error('WebView error:', event?.error?.getErrorInfo());
          }
        })
    }
    .width('100%')
    .height('100%')
  }
}
