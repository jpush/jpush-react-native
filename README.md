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
    // 按需启用 Android 小米通道
    // xiaomi: { appId: process.env.XIAOMI_APP_ID, appKey: process.env.XIAOMI_APP_KEY },
  }],
]
```

- `appKey` 必填，`channel` 默认 `developer-default`。Android 通过 Gradle manifest placeholders 配置，iOS 使用 Info.plist；应用包名、Bundle ID 和极光控制台须一致。小米参数填写后才加入小米依赖，两项都要提供，客户端参数允许带或省略 `MI-` 前缀。
- `iosPushEnvironment` 为 `development`（默认）或 `production`，应与 APNs 凭据、签名和发送环境一致。在 Apple Developer 启用 Push Notifications，在极光控制台配置对应凭据。发送用的 MasterSecret 仅保存在服务端。
- 修改配置后重新生成、构建并安装原生工程，例如 `npx expo prebuild` 后执行 `npx expo run:ios --device` 或 `npx expo run:android --device`。使用 EAS 的项目同样需要重新构建。首次迁移手工维护的原生目录时先保存已有改动。
- 业务在获得用户同意后调用 `JPush.init()`，从插件配置读取接入参数，继续使用 `getRegistrationID`、`addNotificationListener` 和 `removeListener`。iOS 会在应用首次初始化之后的冷启动提前注册通知委托，将通知点击缓存到对应 JS 监听器就绪。初始化时可继续传入原有 iOS 参数。
- 插件通过 AppDelegate 接入，保留 Expo 模板自身的窗口和 Scene 生命周期。使用自定义 AppDelegate 的项目需保留 Expo 的启动和 token 转发，清理重复的手工 JPush 接入代码。
- 已验证 Expo SDK 52–58 默认 Android 和 iOS 模板的 prebuild。使用 iOS 27 SDK 构建并在 iOS 27 上运行时，UIKit 要求宿主采用 Scene 生命周期。Expo 58 的默认模板已采用 Scene；SDK 55 的默认模板在该组合下会在启动时被系统终止。SDK 55 可使用与其配套的工具链，或由宿主迁移 Scene。已在 Expo 55 的 Scene 宿主和 Expo 58 默认宿主验证 APNs 沙箱通知与冷启动点击。[Apple 迁移说明](https://developer.apple.com/documentation/uikit/transitioning-to-the-uikit-scene-based-life-cycle) · [Expo 55 工具链说明](https://expo.dev/changelog/sdk-55)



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

 
