const options = {
  appKey: process.env.JPUSH_APP_KEY,
  channel: 'expo-example',
  iosPushEnvironment: process.env.JPUSH_APNS_ENV || 'development',
};
// Configure any combination through local build environment variables.
for (const [channel, fields] of Object.entries({
  xiaomi: { appId: 'XIAOMI_APP_ID', appKey: 'XIAOMI_APP_KEY' },
  meizu: { appId: 'MEIZU_APP_ID', appKey: 'MEIZU_APP_KEY' },
  oppo: { appId: 'OPPO_APP_ID', appKey: 'OPPO_APP_KEY', appSecret: 'OPPO_APP_SECRET' },
  vivo: { appId: 'VIVO_APP_ID', appKey: 'VIVO_APP_KEY' },
  honor: { appId: 'HONOR_APP_ID' },
  huawei: { agconnectServicesFile: 'HUAWEI_AGCONNECT_FILE' },
})) {
  if (Object.values(fields).some(name => process.env[name])) {
    options[channel] = Object.fromEntries(Object.entries(fields).map(([key, name]) => [key, process.env[name]]));
  }
}
if (process.env.GOOGLE_SERVICES_FILE) options.fcm = true;

module.exports = {
  name: 'JPush Expo',
  slug: 'jpush-expo',
  version: '1.0.0',
  android: {
    package: process.env.ANDROID_PACKAGE || 'com.example.jpushexpo',
    googleServicesFile: process.env.GOOGLE_SERVICES_FILE,
  },
  ios: { bundleIdentifier: process.env.IOS_BUNDLE_ID || 'com.example.jpushexpo' },
  plugins: [['jpush-react-native', options]],
};
