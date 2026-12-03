# Expo 真机推送示例

示例默认使用 Expo SDK 55。先在本机配置 `JPUSH_APP_KEY`，并设置与极光应用一致的 `IOS_BUNDLE_ID` 或 `ANDROID_PACKAGE`。iOS 开发包默认使用 APNs 沙箱。各可选厂商的环境变量见 [app.config.js](app.config.js)。

在此目录执行 `npm install --install-links`，把上级目录的 RN 包作为本地打包依赖安装。再执行 `npx expo prebuild` 和 `npm run ios -- --device` 或 `npm run android -- --device`。iOS 真机需要与该 Bundle ID 匹配的签名。升级本地 RN 源码后重新安装依赖并构建。

在真机同意初始化，等待取得 Registration ID。使用极光控制台向该 ID 定向发送带唯一标记的通知，检查到达和点击事件。测试 iOS 冷启动时先结束进程，从通知打开应用，在页面核对消息 ID、extras 和点击次数。


Android 示例可按需设置 `XIAOMI_APP_ID / XIAOMI_APP_KEY`、`MEIZU_APP_ID / MEIZU_APP_KEY`、`OPPO_APP_ID / OPPO_APP_KEY / OPPO_APP_SECRET`、`VIVO_APP_ID / VIVO_APP_KEY`、`HONOR_APP_ID`、`HUAWEI_AGCONNECT_FILE`、`GOOGLE_SERVICES_FILE`。文件变量指向相应的 Android 客户端 JSON。修改通道后重新 prebuild 和打包。
