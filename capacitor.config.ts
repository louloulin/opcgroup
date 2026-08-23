import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.opcgroup.app",
  appName: "OPC Group",
  webDir: "out",
  server: {
    // App 模式：允许访问外部 API Server
    // 本地开发时指向 localhost 或配置 NEXT_PUBLIC_API_BASE_URL
    cleartext: true,
    androidScheme: "https",
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      launchAutoHide: true,
      backgroundColor: "#0a0a0a",
      androidSplashResourceName: "splash",
    },
  },
};

export default config;
