# Android APK 打包实战（2026-07-08）

## 目标
通过 `assembleDebug` / `assembleRelease` 把 Capacitor 工程打包成可安装的 Android APK。

## 工具链准备

### 1. Android SDK 路径修正
`ANDROID_HOME` 默认指向 `~/Library/Android/sdk`（**不存在**）。实际 SDK 在 Homebrew 安装的路径下：

```bash
export ANDROID_HOME="/opt/homebrew/share/android-commandlinetools"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
```

在 `android/local.properties` 写入：
```
sdk.dir=/opt/homebrew/share/android-commandlinetools
```

### 2. Java 21 安装（关键）
Capacitor 8 的 Android library 需要 Java 21 源兼容，但本机默认是 GraalVM 25：

| JDK | Gradle 8.14 兼容 | Capacitor Android 编译 | 状态 |
|---|---|---|---|
| GraalVM 25 | ❌ class file major version 69 | — | 不可用 |
| OpenJDK 17 | ✅ | ❌ 无效的源发行版：21 | 不可用 |
| OpenJDK 21 | ✅ | ✅ | ✅ **采用** |

安装命令：`brew install openjdk@21`，路径 `/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home`。

### 3. build-tools 36.0.0 安装
项目 `compileSdk = 36`，需要 `build-tools;36.0.0`：
```bash
sdkmanager "build-tools;36.0.0"
```

## 构建命令

```bash
cd opc-group/android
export ANDROID_HOME="/opt/homebrew/share/android-commandlinetools"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export JAVA_HOME="/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home"
export PATH="$JAVA_HOME/bin:$PATH"

./gradlew assembleDebug    # → app-debug.apk（自动用 debug keystore 签名）
./gradlew assembleRelease  # → app-release.apk（需 signingConfig）
```

## Release 签名配置

`app/build.gradle` 添加（用 debug keystore 作为内部测试签名）：

```groovy
signingConfigs {
    release {
        storeFile file(System.getenv("HOME") + "/.android/debug.keystore")
        storePassword "android"
        keyAlias "androiddebugkey"
        keyPassword "android"
    }
}
buildTypes {
    release {
        minifyEnabled false
        proguardFiles getDefaultProguardFile('proguard-android.txt'), 'proguard-rules.pro'
        signingConfig signingConfigs.release  // ← 让 release 用这个签名
    }
}
```

**生产环境**必须换成真实 keystore：
```bash
keytool -genkeypair -v \
  -keystore opc-release.keystore \
  -alias opcgroup \
  -keyalg RSA -keysize 2048 -validity 10000
```

## 最终产物（2026-07-08 21:15）

| 类型 | 文件 | 大小 | 签名方案 | 状态 |
|---|---|---|---|---|
| Debug | `opc-group-debug.apk` | 7.0 MB | v2 scheme | ✅ Verifies |
| Release | `opc-group-release.apk` | 5.7 MB | v2 scheme | ✅ Verifies |

## 验证

```
✓ package: name='com.opcgroup.app' versionCode='1' versionName='1.0'
✓ compileSdkVersion=36, targetSdkVersion=36, minSdkVersion=24
✓ application-label='OPC Group'
✓ launchable-activity: com.opcgroup.app.MainActivity
✓ uses-permission: android.permission.INTERNET
✓ APK Signature Scheme v2: Verified
✓ assets/public/index.html, _next/static/chunks/*.js 全部打包
```

## 安装到设备

```bash
# 1. 启动 emulator（platform-tools 里有 emulator）
emulator -avd Pixel_7_API_34 &

# 2. 安装
adb install -r opc-group-release.apk

# 3. 启动
adb shell am start -n com.opcgroup.app/.MainActivity
```

## 已知限制

1. **Java 路径硬编码**：每次 build 需 export JAVA_HOME，建议写到 `~/.zshrc` 或 `gradle.properties` 的 `org.gradle.java.home`
2. **签名是 debug keystore**：仅供内部测试，不能上架 Google Play
3. **minSdk 24** (Android 7.0)：覆盖 99% 设备，无需调整
