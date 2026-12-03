# 在真机运行 Expo 推送示例

这个示例默认使用 Expo SDK 55，依赖上一级目录的 `jpush-react-native` 源码。要把推送加到自己的 App，请从[已有 Expo 项目接入指南](../documents/Expo-integration.md)开始。

## 安装和配置

首次试用可检出与指南相同的实现提交。已有该版本源码时，从仓库根目录的 `cd example-expo` 开始。

```sh
git clone https://github.com/jpush/jpush-react-native.git
cd jpush-react-native
git switch --detach 7f9a9a62a9284527562d6375e93e105b3634a1a5
cd example-expo
npm install --install-links
node -p "require.resolve('jpush-react-native/app.plugin.js')"
```

在 `example-expo/.env.local` 中设置实际值。将下面的示例包名、Bundle ID 换成极光控制台为该 AppKey 登记的标识。iOS 需要配套的 Push Notifications 能力、描述文件和 APNs 凭据。

```dotenv
JPUSH_APP_KEY=替换为极光应用的AppKey
ANDROID_PACKAGE=com.example.myapp
IOS_BUNDLE_ID=com.example.myapp
JPUSH_APNS_ENV=development
```

基础推送只需以上配置。启用厂商通道时再增加对应变量，同一行的参数要配齐。文件路径以 `example-expo/` 为起点，也可以使用构建环境提供的绝对路径。

| 通道 | 示例读取的环境变量 |
|---|---|
| 小米 | `XIAOMI_APP_ID`、`XIAOMI_APP_KEY` |
| 华为 | `HUAWEI_AGCONNECT_FILE=./config/agconnect-services.json` |
| 荣耀 | `HONOR_APP_ID` |
| OPPO | `OPPO_APP_ID`、`OPPO_APP_KEY`、`OPPO_APP_SECRET` |
| vivo | `VIVO_APP_ID`、`VIVO_APP_KEY` |
| 魅族 | `MEIZU_APP_ID`、`MEIZU_APP_KEY` |
| FCM | `GOOGLE_SERVICES_FILE=./config/google-services.json` |
| 华硕 | 主 SDK 内置，在极光控制台启用 |

[完整示例配置](app.config.js) · [厂商参数与开通说明](../documents/Expo-integration.md#android-vendors)

## 构建并确认收推

SDK 55 默认模板使用 Xcode 27 构建、运行在 iOS 27 时，需要先迁移宿主的 Scene 生命周期。请先核对[工具链和已验证组合](../documents/Expo-integration.md#兼容范围)，再在 `example-expo/` 中执行目标平台的一组命令。

```sh
# Android
npx expo prebuild --platform android
npm run android -- --device
```

```sh
# iOS
npx expo prebuild --platform ios
npm run ios -- --device
```

1. 打开手机上的 **JPush Expo**，点击「同意并初始化推送」，允许系统通知。等候注册，必要时点击「读取 Registration ID」。
2. 用极光控制台向屏幕上的 RID 定向发送通知，在 extras 里填入一个唯一的 `testId`。点击通知后，页面应出现 `notificationOpened`，消息 ID 和标记应与发送端一致。
3. iOS 沙箱与生产发送环境要和签名匹配。核对厂商送达要另外查看厂商 token 和通道路由。

更改上级 RN 包的源码后，重新安装本地依赖，确认变更已进入 `node_modules/jpush-react-native`，再重建安装包。
