# 在 Expo 项目接入极光推送

适用于可以重新构建 Android 或 iOS 安装包的 Expo 项目。JPush 需要编入原生 SDK，标准 Expo Go 无法直接加载它。已有项目可按以下步骤接入；想先跑通一台手机，可直接使用[仓库示例](../example-expo/README.md)。

## 1. 安装含 Expo 插件的版本

Expo 配置插件从 RN 插件 **3.4.0** 开始提供。在**应用项目根目录**执行 `npm view jpush-react-native@3.4.0 version`。返回 `3.4.0` 后，安装该版本和配套的 JCore：

```sh
npm install --save-exact jpush-react-native@3.4.0 jcore-react-native@2.3.8
```

若 npm 尚未提供 3.4.0，可先安装已合入主分支、包含 Expo 功能的源码提交。下列快照的包内版本仍为 `3.3.0`，同号的 npm 包只有普通 RN 入口。[Expo 功能合并记录](https://github.com/jpush/jpush-react-native/pull/983)

```sh
npm install --save-exact 'https://codeload.github.com/jpush/jpush-react-native/tar.gz/7f9a9a62a9284527562d6375e93e105b3634a1a5' jcore-react-native@2.3.8
```

两种安装方式都可用以下命令检查，输出路径应以 `jpush-react-native/app.plugin.js` 结尾。建议提交应用的依赖锁文件，让团队和 EAS 构建使用同一份代码。

```sh
node -p "require.resolve('jpush-react-native/app.plugin.js')"
```

## 2. 准备应用并填写 Expo 配置

在极光控制台创建或选择应用，取得 **AppKey**。Android 填写最终安装包的包名，iOS 填写最终 Bundle ID。在 Apple Developer 为该 App ID 启用 Push Notifications，使用相应描述文件签名，并在极光控制台配置匹配的 APNs 凭据。极光 MasterSecret 和 FCM 服务账号私钥仅供发送端使用。[极光 iOS 接入说明](https://docs.jiguang.cn/jpush/client/iOS/ios_guide_new)

在项目根目录的 `.env.local` 填写实际值。只开发一个平台时只需准备该平台的标识。

```dotenv
JPUSH_APP_KEY=替换为极光应用的AppKey
ANDROID_PACKAGE=com.example.myapp
IOS_BUNDLE_ID=com.example.myapp
JPUSH_APNS_ENV=development
```

以下是完整的 `app.config.js` 示例。它保留已有 Expo 配置；若 `plugins` 已有 `jpush-react-native`，直接编辑原有条目，保持一项。使用静态 `app.json` 时，填写对应的 JSON 字符串或布尔值，环境变量表达式放在动态配置文件中。

```js
module.exports = ({ config }) => {
  const push = {
    appKey: process.env.JPUSH_APP_KEY,
    channel: 'developer-default',
    iosPushEnvironment: process.env.JPUSH_APNS_ENV || 'development',
    // 按需取消对应行的注释，并设置该行的所有环境变量。
    // xiaomi: { appId: process.env.XIAOMI_APP_ID, appKey: process.env.XIAOMI_APP_KEY },
    // honor: { appId: process.env.HONOR_APP_ID },
    // oppo: { appId: process.env.OPPO_APP_ID, appKey: process.env.OPPO_APP_KEY, appSecret: process.env.OPPO_APP_SECRET },
    // vivo: { appId: process.env.VIVO_APP_ID, appKey: process.env.VIVO_APP_KEY },
    // meizu: { appId: process.env.MEIZU_APP_ID, appKey: process.env.MEIZU_APP_KEY },
  };

  // 可选。华为读取插件选项，FCM 使用 Expo 的 android.googleServicesFile。
  if (process.env.HUAWEI_AGCONNECT_FILE) {
    push.huawei = { agconnectServicesFile: process.env.HUAWEI_AGCONNECT_FILE };
  }
  if (process.env.GOOGLE_SERVICES_FILE) push.fcm = true;

  return {
    ...config,
    android: {
      ...config.android,
      package: process.env.ANDROID_PACKAGE || config.android?.package,
      ...(process.env.GOOGLE_SERVICES_FILE && {
        googleServicesFile: process.env.GOOGLE_SERVICES_FILE,
      }),
    },
    ios: {
      ...config.ios,
      bundleIdentifier: process.env.IOS_BUNDLE_ID || config.ios?.bundleIdentifier,
    },
    plugins: [...(config.plugins || []), ['jpush-react-native', push]],
  };
};
```

`appKey` 必填，`channel` 可省略，默认 `developer-default`。iOS 的 `iosPushEnvironment` 默认 `development`。开发签名通常使用 `development`，Ad Hoc、TestFlight 和 App Store 分发签名通常使用 `production`。将插件选项、极光侧凭据、发送环境与**最终签名**的 `aps-environment` 对齐。可在 Mac 上对解包后的 App 执行 `codesign -d --entitlements - --xml /path/to/Your.app` 核对。[Apple 对 APNs 环境的说明](https://developer.apple.com/documentation/bundleresources/entitlements/aps-environment)

<a id="android-vendors"></a>

## 3. 按需启用 Android 厂商通道

只使用极光基础通道时可直接到第 4 步。要接入厂商通道，先在厂商平台注册同包名应用，按厂商要求配置实际签名，再到**极光控制台 → 消息推送 → 推送设置 → 集成设置**填写服务端参数并启用通道。在上例的 `push` 对象中按需添加下表中的通道配置，多个通道可以同时启用。[厂商参数申请](https://docs.jiguang.cn/jpush/client/Android/android_3rd_param) · [逐厂商原生指南](https://docs.jiguang.cn/jpush/client/Android/android_3rd_guide)

| 通道 | 加到 `push` 的配置 | 值与文件 |
|---|---|---|
| 小米 | `xiaomi: { appId, appKey }` | 两项均为字符串，可带或省略 `MI-` |
| 华为 | `huawei: { agconnectServicesFile: './config/agconnect-services.json' }` | 从华为应用下载 JSON。插件配置 HMS 仓库、AGConnect 并复制文件 |
| 荣耀 | `honor: { appId }` | 荣耀 AppID 字符串，插件配置荣耀 Maven 仓库 |
| OPPO | `oppo: { appId, appKey, appSecret }` | 厂商客户端 SDK 要求的三项字符串，可带或省略 `OP-` |
| vivo | `vivo: { appId, appKey }` | 两项均为字符串 |
| 魅族 | `meizu: { appId, appKey }` | 两项均为字符串，可带或省略 `MZ-` |
| FCM | `fcm: true` | 同时设置 Expo 的 `android.googleServicesFile`，例如 `./config/google-services.json`。使用 Firebase 为该 Android App 下载的客户端 JSON |

例如同时接华为与 FCM，可将两个 JSON 放在项目根目录下的 `config/`，再为第 2 步的配置增加以下环境变量。其他五个通道的完整环境变量写法可直接参考[可运行的全厂商配置](../example-expo/app.config.js)。

```dotenv
HUAWEI_AGCONNECT_FILE=./config/agconnect-services.json
GOOGLE_SERVICES_FILE=./config/google-services.json
```

移除选项或设为 `false` 后重新生成、构建并安装，才能从安装包移除该适配包。文件源应保存在生成的 `android/` 目录以外。关闭华为时插件只清理自己生成且内容未被手改的副本；其他 Firebase 功能仍使用 `android.googleServicesFile` 时保留该字段。蔚来独立通道已从 JPush Android SDK 6.1.0 起停用。[Android SDK 更新记录](https://docs.jiguang.cn/jpush/jpush_changelog/updates_Android)

## 4. 生成并安装原生 App

SDK 55 原模板使用 Xcode 27 给 iOS 27 设备打包时，先检查文末的[宿主兼容范围](#兼容范围)。Expo 通过 autolinking 链接 JPush 和 JCore，配置插件写入两端所需的原生配置。从应用根目录执行目标平台的一组命令。Android 本地需配置 Android SDK 并连接已开启 USB 调试的手机。iOS 本地需使用装有 Xcode、CocoaPods 的 Mac 和已配好签名的设备。

```sh
# Android
npx expo prebuild --platform android
npx expo run:android --device
```

```sh
# iOS
npx expo prebuild --platform ios
npx expo run:ios --device
```

AppKey、厂商通道、JSON、APNs 环境或原生包版本变动后，需要重新构建并安装。若应用已手工维护原生目录，先提交或备份改动，检查 prebuild 差异；从手工 JPush 接入迁移时检查重复的生命周期注册、Gradle 依赖及 APNs 回调。

**使用 EAS 时**，首次接入可按官方说明登录并运行 `eas build:configure` 生成 `eas.json`，在所选构建环境提供同一套变量及文件。华为和 FCM 的 JSON 可用 EAS 文件类型环境变量传入，值是构建机上的文件路径。未随构建上传 `android/`、`ios/` 时由 EAS 执行 prebuild；已提交并上传原生目录的项目要先在本地生成配置并提交原生变更。然后使用已有的 EAS profile 重新构建，例如 `eas build --platform android --profile development`。若 profile 启用了 `developmentClient: true`，先运行 `npx expo install expo-dev-client`。[EAS 构建说明](https://docs.expo.dev/build/setup/) · [原生目录与 prebuild](https://docs.expo.dev/workflow/continuous-native-generation/) · [EAS 文件环境变量](https://docs.expo.dev/eas/environment-variables/faq/)

## 5. 初始化并取得 Registration ID

在应用根组件挂载监听器，获得用户隐私同意后调用 `JPush.init()`。Android 13 及以上还要通过 `PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS)` 申请显示通知权限。以下函数使用原插件 API，可在已获得同意的根组件 effect 中调用，将它返回的函数作为清理函数。

```js
import JPush from 'jpush-react-native';

export function startPush(onNotification, onRegistrationId) {
  const readId = () => JPush.getRegistrationID(({ registerID }) => {
    if (registerID) onRegistrationId(registerID);
  });
  const onConnect = ({ connectEnable }) => {
    if (connectEnable) readId();
  };

  JPush.addNotificationListener(onNotification);
  JPush.addConnectEventListener(onConnect);
  JPush.init();
  readId();

  return () => {
    JPush.removeListener(onNotification);
    JPush.removeListener(onConnect);
  };
}
```

首次取得 RID 可能晚于 `init()` 返回，因此要保留连接监听。完整的权限申请、RID 显示和监听器清理代码见[示例 App](../example-expo/App.js)。

Android 和 iOS 都通过 `JPush.addNotificationListener` 接收远程通知点击，回调中的 `notificationEventType` 为 `notificationOpened`。请按示例先注册监听器，再调用 `JPush.init()`。

- Android 收到通知点击广播时会暂存最近一次点击，在 `JPush.init()` 中发送并清除。RN 上下文已就绪时，SDK 的通知点击回调可直接发送事件。
- iOS 应用首次调用 `JPush.init()` 后，后续冷启动会在 AppDelegate 中提前注册通知委托。如果远程或本地通知的点击先于对应的 JS 监听器注册，插件会暂存点击，待该监听器注册后再发送。

## 6. 验收与排查

1. **基础推送**：打开已安装的自定义 App，授权并取得本机 RID。在极光控制台按这个 RID 定向发送一条通知，在 extras 中加唯一标记（例如 `{"testId":"expo-check-01"}`），记下消息 ID。
2. **通知点击**：点击该通知，核对 JS 事件的 `notificationEventType === 'notificationOpened'`、`messageID` 和 `extras.testId`。验证 iOS 冷启动时，在发送前结束 App 进程，从系统通知打开，确认同一标记只收到一次点击。发送端使用 REST API 时，沙箱选择 `options.apns_production: false`，生产选择 `true`。
3. **厂商送达**：在对应机型确认已注册厂商 token，再发送并核对极光侧按通道展示的实际路由、设备通知和点击。RID 只证明设备已向极光注册。FCM 可使用具备 Google Play 服务的设备。[极光推送排查](https://docs.jiguang.cn/jpush/practice/push_troubleshooting)

| 现象 | 先检查什么 |
|---|---|
| 找不到 `jpush-react-native/app.plugin.js` 或无法解析插件 | 回到第 1 步检查安装来源和入口路径 |
| JS 报 `NATIVE_MODULE_UNAVAILABLE` | 确认打开的是重新构建并安装的自定义 App；原生包变更后仅刷新 JS 不会更新二进制 |
| RID 一直为空 | 核对 AppKey、包名或 Bundle ID、网络和连接回调；用当前安装包重新读取 |
| 有 RID，iOS 通知未展示 | 核对系统通知权限、Apple 能力与签名、最终 APNs entitlement、极光控制台凭据及发送环境 |
| Android 能收到通知，但不确定是否走厂商 | 检查所选适配包、厂商参数及控制台开通状态，用厂商 token 和该消息的实际路由核对 |

## 兼容范围

按 Expo SDK 选择配套的 RN。双端原生构建验证使用过 Expo 55.0.32 / RN 0.83.10、56.0.24 / 0.85.3、57.0.34 / 0.86.3、58.1.1 / 0.88.1。[Expo 与 RN 版本对应表](https://docs.expo.dev/versions/latest/)

| 环境 | 已验证范围 |
|---|---|
| Expo SDK 52–54 | 默认 iOS、Android 模板生成，含 Android 各厂商选项 |
| Expo SDK 55–58 | 两端原生构建。SDK 55–58 的全通道 Android APK 均已解包检查；SDK 55 另外检查了开启 R8 的 Release 包 |
| 端到端送达 | iOS 的 SDK 55 已迁移 Scene 的宿主及 SDK 58 默认宿主通过 APNs 沙箱收推和冷启动点击；Android 基础通道及 FCM 均在对应模拟器完成定向送达与点击。国内品牌机离线送达及生产 APNs 仍待对应环境实测 |

**SDK 55 的 iOS 工具链边界**：使用 iOS 27 SDK 构建并在 iOS 27 上运行时，UIKit 要求宿主采用 Scene 生命周期。SDK 55 原模板在这组条件下启动会被系统终止，禁用推送插件的对照包复现相同结果。使用 SDK 55 对应的工具链，或先迁移宿主窗口生命周期；SDK 58 默认模板已采用 Scene。JPush 点击处理接在 `AppDelegate`。[Apple 迁移说明](https://developer.apple.com/documentation/uikit/transitioning-to-the-uikit-scene-based-life-cycle) · [Expo 55 工具链](https://expo.dev/changelog/sdk-55)
