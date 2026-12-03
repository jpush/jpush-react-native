const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');

// Exercise the actual registered mod callbacks without installing Expo in bare RN tests.
function plugin(file, mods) {
  const filename = path.join(__dirname, '../plugin', file);
  const local = createRequire(filename);
  const module = { exports: {} };
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), {
    require: id => id === 'expo/config-plugins' ? mods : local(id),
    module, __dirname: path.dirname(filename),
  }, { filename });
  return module.exports;
}

function runMod(data) {
  return (config, action) => {
    action({ modResults: data });
    return config;
  };
}

test('Gradle options can be changed or removed on repeated prebuild', () => {
  const build = { contents: 'android { defaultConfig { manifestPlaceholders["host"] = "value" } }\n' };
  const application = { language: 'kt', contents: 'override fun onCreate() {\n    super.onCreate()\n}' };
  const apply = plugin('withAndroid.js', {
    withAppBuildGradle: runMod(build), withMainApplication: runMod(application),
    withProjectBuildGradle: c => c, withDangerousMod: c => c,
  });
  const options = { appKey: 'key', channel: 'a"$b // jpush-react-native end', xiaomi: { appId: 'MI-1', appKey: '2' } };
  apply({}, options);
  const first = build.contents;
  assert.ok(first.includes('MI-1') && first.includes('MI-2') && !first.includes('MI-MI-'));
  assert.ok(first.includes('a\\"\\$b'));
  apply({}, options);
  assert.equal(build.contents, first);
  assert.equal(application.contents.match(/registerActivityLifecycle/g).length, 1);
  apply({}, { appKey: 'another', channel: 'dev' });
  assert.ok(build.contents.includes('"host"') && build.contents.includes('another'));
  assert.doesNotMatch(build.contents, /XIAOMI|cn\.jiguang\.sdk\.plugin:xiaomi/);
});

test('a host-owned Huawei plugin is preserved when the channel is toggled', () => {
  const build = { language: 'groovy', contents: "apply plugin: 'com.huawei.agconnect'\n" };
  const apply = plugin('withAndroid.js', {
    withAppBuildGradle: runMod(build), withMainApplication: c => c,
    withProjectBuildGradle: c => c, withDangerousMod: c => c,
  });
  const base = { appKey: 'base', channel: 'demo' };
  apply({}, { ...base, huawei: { agconnectServicesFile: 'huawei.json' } });
  assert.equal(build.contents.match(/apply plugin: ['"]com\.huawei\.agconnect['"]/g).length, 1);
  apply({}, base);
  assert.match(build.contents, /apply plugin: 'com\.huawei\.agconnect'/);
  assert.doesNotMatch(build.contents, /cn\.jiguang\.sdk\.plugin:huawei/);
});

test('Kotlin application modules apply the Huawei and Google plugins with Kotlin syntax', () => {
  const build = { language: 'kt', contents: 'plugins { id("com.android.application") }\n' };
  const apply = plugin('withAndroid.js', {
    withAppBuildGradle: runMod(build), withMainApplication: c => c,
    withProjectBuildGradle: c => c, withDangerousMod: c => c,
  });
  const conf = { android: { googleServicesFile: './firebase.json' } };
  const base = { appKey: 'key', channel: 'dev' };
  apply(conf, { ...base, fcm: true, huawei: { agconnectServicesFile: './hms.json' } });
  assert.match(build.contents, /apply\(plugin = "com.huawei.agconnect"\)/);
  assert.match(build.contents, /apply\(plugin = "com.google.gms.google-services"\)/);
  apply(conf, base);
  assert.doesNotMatch(build.contents, /agconnect|google-services|:fcm:/);
});

test('Swift templates share the same launch hook and preserve an existing token callback', () => {
  const host = { language: 'swift', contents: [
    'class AppDelegate: ExpoAppDelegate {',
    '  override func application(_ app: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {',
    '    return super.application(app, didFinishLaunchingWithOptions: options)', '  }',
    '  override func application(_ app: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken token: Data) {',
    '    otherPush.register(token)', '  }', '}',
  ].join('\n') };
  const apply = plugin('withIOS.js', { withAppDelegate: runMod(host), withDangerousMod: c => c });
  apply({});
  const once = host.contents;
  apply({});
  assert.equal(host.contents, once);
  assert.match(once, /JPushExpoNotifications\.registerDeviceToken\(token\)/);
  assert.match(once, /otherPush\.register\(token\)/);
  assert.equal(once.match(/didRegisterForRemoteNotificationsWithDeviceToken/g).length, 1);
  assert.doesNotMatch(once, /SceneDelegate/);
});

test('Objective-C++ templates receive the same hooks and retain their superclass callback', () => {
  const host = { language: 'objcpp', contents: [
    '#import "AppDelegate.h"', '@implementation AppDelegate',
    '- (BOOL)application:(UIApplication *)app didFinishLaunchingWithOptions:(NSDictionary *)options {',
    '  return [super application:app didFinishLaunchingWithOptions:options];', '}', '@end',
  ].join('\n') };
  const apply = plugin('withIOS.js', { withAppDelegate: runMod(host), withDangerousMod: c => c });
  apply({});
  const first = host.contents;
  apply({});
  assert.equal(host.contents, first);
  assert.ok(first.includes('[JPushExpoNotifications applicationDidFinishLaunching]'));
  assert.ok(first.includes('[super application:application didRegisterForRemoteNotificationsWithDeviceToken:deviceToken]'));
  assert.equal(first.match(/#import <JPushRN\/JPushExpoNotifications.h>/g).length, 1);
});
