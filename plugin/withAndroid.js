const { withAppBuildGradle, withMainApplication } = require('expo/config-plugins');

// Keep unrelated placeholders and dependencies. Re-running prebuild replaces only our block.
const start = '// jpush-react-native begin';
const end = '// jpush-react-native end';
function updateGradle(source, lines) {
  const block = /^\/\/ jpush-react-native begin[ \t]*\r?\n[\s\S]*?^\/\/ jpush-react-native end[ \t]*\r?$/m;
  if (/^\/\/ jpush-react-native begin[ \t]*\r?$/m.test(source) && !block.test(source)) {
    throw new Error('[jpush-react-native] Incomplete generated Gradle block');
  }
  source = source.replace(block, '');
  return source.trimEnd() + '\n\n' + [start, ...lines, end].join('\n') + '\n';
}

function literal(value) {
  return JSON.stringify(value).replace(/\$/g, '\\$');
}

function miValue(value) {
  return value.startsWith('MI-') ? value : 'MI-' + value;
}

module.exports = function withAndroid(config, { appKey, channel, xiaomi }) {
  config = withAppBuildGradle(config, mod => {
    const values = { JPUSH_APPKEY: appKey, JPUSH_CHANNEL: channel };
    if (xiaomi) {
      values.XIAOMI_APPID = miValue(xiaomi.appId);
      values.XIAOMI_APPKEY = miValue(xiaomi.appKey);
    }
    const lines = ['android {', '    defaultConfig {'];
    for (const [key, value] of Object.entries(values)) {
      lines.push('        manifestPlaceholders["' + key + '"] = ' + literal(value));
    }
    lines.push('    }', '}');
    if (xiaomi) lines.push('dependencies {', '    implementation("cn.jiguang.sdk.plugin:xiaomi:6.3.0")', '}');
    mod.modResults.contents = updateGradle(mod.modResults.contents, lines);
    return mod;
  });
  return withMainApplication(config, mod => {
    const call = 'cn.jiguang.plugins.push.JPushModule.registerActivityLifecycle(this)';
    const source = mod.modResults.contents;
    if (!/\bJPushModule\s*\.\s*registerActivityLifecycle\s*\(\s*this\s*\)/.test(source)) {
      const anchor = /^([ \t]*)super\.onCreate\(\);?[ \t]*\r?$/m;
      if (!anchor.test(source)) throw new Error('[jpush-react-native] Cannot locate Application.onCreate');
      mod.modResults.contents = source.replace(anchor, (match, indent) =>
        match + '\n' + indent + call + (mod.modResults.language === 'java' ? ';' : ''));
    }
    return mod;
  });
};
