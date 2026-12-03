const options = {
  appKey: process.env.JPUSH_APP_KEY,
  channel: 'expo-example',
  iosPushEnvironment: process.env.JPUSH_APNS_ENV || 'development',
};
if (process.env.XIAOMI_APP_ID || process.env.XIAOMI_APP_KEY) {
  options.xiaomi = { appId: process.env.XIAOMI_APP_ID, appKey: process.env.XIAOMI_APP_KEY };
}

module.exports = {
  name: 'JPush Expo',
  slug: 'jpush-expo',
  version: '1.0.0',
  android: { package: process.env.ANDROID_PACKAGE || 'com.example.jpushexpo' },
  ios: { bundleIdentifier: process.env.IOS_BUNDLE_ID || 'com.example.jpushexpo' },
  plugins: [['jpush-react-native', options]],
};
