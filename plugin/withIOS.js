const fs = require('node:fs');
const path = require('node:path');
const { IOSConfig, withAppDelegate, withDangerousMod } = require('expo/config-plugins');

const header = '#import <JPushRN/JPushExpoNotifications.h>';
function inject(source, anchor, code, description) {
  if (!anchor.test(source)) throw new Error('[jpush-react-native] Cannot locate ' + description + ' in AppDelegate');
  return source.replace(anchor, (...match) => match[0] + '\n  ' + code(match));
}

function swift(source) {
  if (!source.includes('JPushExpoNotifications.applicationDidFinishLaunching()')) {
    source = inject(source, /\bfunc\s+application\s*\([^{}]*?\bdidFinishLaunchingWithOptions\b[^{}]*?\)\s*->\s*Bool\s*\{/,
      () => 'JPushExpoNotifications.applicationDidFinishLaunching()', 'didFinishLaunchingWithOptions');
  }
  if (source.includes('JPushExpoNotifications.registerDeviceToken(')) return source;
  const method = /\bfunc\s+application\s*\([^{}]*?\bdidRegisterForRemoteNotificationsWithDeviceToken\s+(\w+)\s*:\s*(?:Foundation\.)?Data\s*\)\s*\{/;
  if (method.test(source)) {
    return inject(source, method, ([, token]) => 'JPushExpoNotifications.registerDeviceToken(' + token + ')', 'device-token callback');
  }
  if (source.includes('didRegisterForRemoteNotificationsWithDeviceToken')) {
    throw new Error('[jpush-react-native] Cannot extend the existing Swift device-token callback');
  }
  return inject(source, /\bclass\s+AppDelegate\s*:[^{]+\{/, () => [
    'public override func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {',
    '    super.application(application, didRegisterForRemoteNotificationsWithDeviceToken: deviceToken)',
    '    JPushExpoNotifications.registerDeviceToken(deviceToken)',
    '  }',
  ].join('\n'), 'AppDelegate class');
}

function objc(source) {
  if (!source.includes(header)) source = header + '\n' + source;
  if (!source.includes('[JPushExpoNotifications applicationDidFinishLaunching]')) {
    source = inject(source, /-\s*\(\s*BOOL\s*\)\s*application\s*:[^{};]*?\bdidFinishLaunchingWithOptions\s*:[^{};]*?\{/,
      () => '[JPushExpoNotifications applicationDidFinishLaunching];', 'didFinishLaunchingWithOptions');
  }
  if (source.includes('[JPushExpoNotifications registerDeviceToken:')) return source;
  const method = /-\s*\(\s*void\s*\)\s*application\s*:[^{};]*?\bdidRegisterForRemoteNotificationsWithDeviceToken\s*:\s*\([^)]*\)\s*(\w+)\s*\{/;
  if (method.test(source)) {
    return inject(source, method, ([, token]) => '[JPushExpoNotifications registerDeviceToken:' + token + '];', 'device-token callback');
  }
  if (source.includes('didRegisterForRemoteNotificationsWithDeviceToken')) {
    throw new Error('[jpush-react-native] Cannot extend the existing Objective-C device-token callback');
  }
  const implementation = /(@implementation\s+AppDelegate\b[\s\S]*?)(\n@end\b)/;
  if (!implementation.test(source)) throw new Error('[jpush-react-native] Cannot locate AppDelegate implementation');
  return source.replace(implementation, (_, body, end) => body + '\n\n' + [
    '- (void)application:(UIApplication *)application didRegisterForRemoteNotificationsWithDeviceToken:(NSData *)deviceToken {',
    '  [super application:application didRegisterForRemoteNotificationsWithDeviceToken:deviceToken];',
    '  [JPushExpoNotifications registerDeviceToken:deviceToken];',
    '}',
  ].join('\n') + end);
}

module.exports = function withIOS(config) {
  config = withAppDelegate(config, mod => {
    mod.modResults.contents = mod.modResults.language === 'swift'
      ? swift(mod.modResults.contents) : objc(mod.modResults.contents);
    return mod;
  });
  return withDangerousMod(config, ['ios', async mod => {
    const delegate = IOSConfig.Paths.getAppDelegateFilePath(mod.modRequest.projectRoot);
    if (delegate.endsWith('.swift')) {
      const dir = path.dirname(delegate);
      const headers = fs.readdirSync(dir).filter(name => name.endsWith('-Bridging-Header.h'));
      if (headers.length !== 1) throw new Error('[jpush-react-native] Expected one Swift bridging header next to AppDelegate.swift');
      const file = path.join(dir, headers[0]);
      if (!fs.readFileSync(file, 'utf8').includes(header)) fs.appendFileSync(file, '\n' + header + '\n');
    }
    return mod;
  }]);
};
