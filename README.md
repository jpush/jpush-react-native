# JPush-React-Native

## Expo 接入（Android / iOS）

使用自定义开发包或独立发布包。标准 Expo Go 的原生模块由其安装包决定，接入 JPush 后需要重新编译原生 App。安装本分支或包含此配置插件的版本，以及配套的 `jcore-react-native`。从源码运行可参照 [Expo 示例](example-expo/README.md)。

在现有的 `app.config.js` 中加入插件，也可以在 `app.json` 中填写对应值。

```js
plugins: [
  ['jpush-react-native', {
    appKey: process.env.JPUSH_APP_KEY,
    channel: 'developer-default',
    iosPushEnvironment: 'development',
    // 可选 Android 厂商通道，下面以小米为例
    // xiaomi: { appId: process.env.XIAOMI_APP_ID, appKey: process.env.XIAOMI_APP_KEY },
  }],
]
```

- `appKey` 必填，`channel` 默认 `developer-default`。Android 通过 Gradle manifest placeholders 配置，iOS 使用 Info.plist；应用包名、Bundle ID 和极光控制台须一致。厂商通道按下面的配置分别启用。
- `iosPushEnvironment` 为 `development`（默认）或 `production`，应与 APNs 凭据、签名和发送环境一致。在 Apple Developer 启用 Push Notifications，在极光控制台配置对应凭据。发送用的 MasterSecret 仅保存在服务端。
- 修改配置后重新生成、构建并安装原生工程，例如 `npx expo prebuild` 后执行 `npx expo run:ios --device` 或 `npx expo run:android --device`。使用 EAS 的项目同样需要重新构建。首次迁移手工维护的原生目录时先保存已有改动。
- 业务在获得用户同意后调用 `JPush.init()`，从插件配置读取接入参数，继续使用 `getRegistrationID`、`addNotificationListener` 和 `removeListener`。iOS 会在应用首次初始化之后的冷启动提前注册通知委托，将通知点击缓存到对应 JS 监听器就绪。初始化时可继续传入原有 iOS 参数。
- 插件通过 AppDelegate 接入，保留 Expo 模板自身的窗口和 Scene 生命周期。使用自定义 AppDelegate 的项目需保留 Expo 的启动和 token 转发，清理重复的手工 JPush 接入代码。
- 已验证 Expo SDK 52–58 默认 Android 和 iOS 模板的 prebuild。使用 iOS 27 SDK 构建并在 iOS 27 上运行时，UIKit 要求宿主采用 Scene 生命周期。Expo 58 的默认模板已采用 Scene；SDK 55 的默认模板在该组合下会在启动时被系统终止。SDK 55 可使用与其配套的工具链，或由宿主迁移 Scene。已在 Expo 55 的 Scene 宿主和 Expo 58 默认宿主验证 APNs 沙箱通知与冷启动点击。[Apple 迁移说明](https://developer.apple.com/documentation/uikit/transitioning-to-the-uikit-scene-based-life-cycle) · [Expo 55 工具链说明](https://expo.dev/changelog/sdk-55)




### Android 厂商通道

在 `plugins` 的 `jpush-react-native` 选项中按需添加下列字段。多个通道可以一起使用。省略字段或设置为 `false` 会移除本插件所加的对应适配包。JPush 6.3.0 的适配包通过 Maven 引入配套厂商 SDK。

| 通道 | 插件选项 | 客户端配置 |
|---|---|---|
| 小米 | `xiaomi: { appId, appKey }` | 两项必填，可带或省略 `MI-` 前缀 |
| 华为 | `huawei: { agconnectServicesFile: './config/agconnect-services.json' }` | 插件添加 HMS 仓库和 AGConnect 构建插件，将 JSON 复制到生成的应用模块 |
| 荣耀 | `honor: { appId }` | 插件添加荣耀 Maven 仓库并写入应用 ID |
| OPPO | `oppo: { appId, appKey, appSecret }` | 三项必填，可带或省略 `OP-` 前缀；使用 OPPO 客户端 SDK 要求的参数 |
| vivo | `vivo: { appId, appKey }` | 两项均为字符串 |
| 魅族 | `meizu: { appId, appKey }` | 两项必填，可带或省略 `MZ-` 前缀 |
| Google FCM | `fcm: true` | 同时设置 Expo 标准字段 `android.googleServicesFile` 指向应用的 `google-services.json`，由 Expo 管理 Google Services |
| 华硕 | 无需插件选项 | JPush 主 SDK 已包含华硕接收器，按极光控制台说明启用，具体取决于机型和系统 |

将华为和 FCM 的源 JSON 放在生成的 `android/` 目录以外，并保证其中的 Android 包名与实际构建一致。关闭华为通道时，插件清理自己生成且内容未被手改的配置副本。Firebase 如同时用于其他功能，可以独立保留 `android.googleServicesFile`。

在各厂商平台申请推送能力，按厂商要求核对包名和签名，并在极光控制台配置、启用相应通道。验收厂商送达时使用对应品牌真机，先确认厂商 token，再用 Registration ID 定向发送并核对实际路由。`MasterSecret`、FCM 服务账号私钥等发送凭据仅在服务端使用。蔚来独立通道已从 JPush Android SDK 6.1.0 起停止支持。[厂商集成指南](https://docs.jiguang.cn/jpush/client/Android/android_3rd_guide) · [厂商参数申请](https://docs.jiguang.cn/jpush/client/Android/android_3rd_param) · [Android SDK 更新记录](https://docs.jiguang.cn/jpush/jpush_changelog/updates_Android)

## ChangeLog

1. 从RN-JPush2.7.5开始，重新支持TypeScript
2. 由于RN-JCore1.6.0存在编译问题，从RN-JCore1.7.0开始，还是需要在AndroidManifest.xml中添加配置代码，具体参考 配置-2.1 Android


## 1. 安装

```
npm install jpush-react-native --save
```

* 注意：如果项目里没有jcore-react-native，需要安装

  ```
  npm install jcore-react-native --save
  ```
安装完成后连接原生库
进入到根目录执行<br/>
react-native link<br/>
或<br/>
react-native link jpush-react-native<br/>
react-native link jcore-react-native

## 2. 配置

### 2.1 Android

* build.gradle

  ```
  android {
        defaultConfig {
            applicationId "yourApplicationId"           //在此替换你的应用包名
            ...
            manifestPlaceholders = [
                    JPUSH_APPKEY: "yourAppKey",         //在此替换你的APPKey
                    JPUSH_CHANNEL: "yourChannel"        //在此替换你的channel
            ]
        }
    }
  ```

  ```
  dependencies {
        ...
        implementation project(':jpush-react-native')  // 添加 jpush 依赖
        implementation project(':jcore-react-native')  // 添加 jcore 依赖
    }
  ```

* setting.gradle

  ```
  include ':jpush-react-native'
  project(':jpush-react-native').projectDir = new File(rootProject.projectDir, '../node_modules/jpush-react-native/android')
  include ':jcore-react-native'
  project(':jcore-react-native').projectDir = new File(rootProject.projectDir, '../node_modules/jcore-react-native/android')
  ```


* AndroidManifest.xml  (从插件3.2.6版本开始，不需要配置该内容)

  ```
  <meta-data
  	android:name="JPUSH_CHANNEL"
  	android:value="${JPUSH_CHANNEL}" />
  <meta-data
  	android:name="JPUSH_APPKEY"
  	android:value="${JPUSH_APPKEY}" />    
  ```

### 2.2 iOS
注意：您需要打开ios目录下的.xcworkspace文件修改您的包名

### 2.2.1 pod

```
pod install
```

* 注意：如果项目里使用pod安装过，请先执行命令

  ```
  pod deintegrate
  ```

### 2.2.2 手动方式

* Libraries

  ```
  Add Files to "your project name"
  node_modules/jcore-react-native/ios/RCTJCoreModule.xcodeproj
  node_modules/jpush-react-native/ios/RCTJPushModule.xcodeproj
  ```

* Capabilities

  ```
  Push Notification --- ON
  ```

* Build Settings

  ```
  All --- Search Paths --- Header Search Paths --- +
  $(SRCROOT)/../node_modules/jcore-react-native/ios/RCTJCoreModule/
  $(SRCROOT)/../node_modules/jpush-react-native/ios/RCTJPushModule/
  ```

* Build Phases

  ```
  libz.tbd
  libresolv.tbd
  UserNotifications.framework
  libRCTJCoreModule.a
  libRCTJPushModule.a
  ```

## 3. 引用

### 3.1 Android

参考：[MainApplication.java](https://github.com/jpush/jpush-react-native/tree/master/example/android/app/src/main/java/com/example/MainApplication.java)

### 3.2 iOS

参考：[AppDelegate.m](https://github.com/jpush/jpush-react-native/tree/master/example/ios/example/AppDelegate.m) 

### 3.3 js

参考：[App.js](https://github.com/jpush/jpush-react-native/blob/dev/example/App.js) 

## 4. API

详见：[index.js](https://github.com/jpush/jpush-react-native/blob/master/index.js)

### 4.1 Android 请求订阅厂商通知通道

JPush Android SDK 6.2.0 起支持请求订阅厂商通知通道。当前仅支持已集成并注册小米通道的小米设备，且调用时应用需处于前台、屏幕已点亮。

```javascript
const commandListener = result => {
  if (result.command === 2012) {
    const channelResults = result.openChannelResult
      ? JSON.parse(result.openChannelResult)
      : [];
    console.log(result.commandResult, result.platform, channelResults);
  }
};

JPush.addCommandEventListener(commandListener);
JPush.requestSubscribeChannel(["YOUR_XIAOMI_CHANNEL_ID"]);

// 页面销毁时移除监听
JPush.removeListener(commandListener);
```

- `channelIds`：在小米后台审核通过的订阅类 channel ID 数组，单次最多处理 3 个。
- `commandResult`：请求结果码；`0` 表示正常拉起弹窗并返回用户操作结果。
- `openChannelResult`：各 channel 处理结果的 JSON 数组字符串，例如 `[{"channelId":"xxx","code":100}]`。
- `platform`：厂商平台，当前小米为 `1`。
- 回调命令固定为 `command === 2012`。弹窗 30 秒内最多拉起一次，同一 channel 每月最多拉起两次。

`commandResult` 常见结果码：

- `0`：正常拉起弹窗并返回用户操作结果。
- `-100`：当前版本不支持；`-200`：鉴权失败；`-300`：应用不在前台或屏幕未点亮。
- `-500`：触发频控；`-700`：用户取消；`-800`：应用没有通知权限。

`openChannelResult` 中每个 channel 的 `code`：`100` 成功，`-100` 失败，
`-200` 用户拒绝，`-300` 已存在且开启，`-400` 已存在但关闭，`-500` channel ID 非法。

### 4.2 3.3.0 升级

Android/iOS JPush6.3.0、配套JCore5.6.0，要求jcore-react-native>=2.3.8并重编原生工程。新增2013订阅、UPS停恢复、Android停止崩溃采集入口、iOS诊断开关及Live Activity Token绑定/解绑；旧2012接口兼容。详见[平台矩阵、Promise/事件及错误契约](documents/SDK-3.3-upgrade.md)。

## 5.  其他

* 集成前务必将example工程跑通
* 如有紧急需求请前往[极光社区](https://community.jiguang.cn/c/question)
* 上报问题还麻烦先调用JPush.setLoggerEnable(true}，拿到debug日志

 
