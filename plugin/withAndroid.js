const { withAppBuildGradle, withMainApplication, withProjectBuildGradle, withDangerousMod } = require('expo/config-plugins');

const { resolveVendors, syncHuaweiFile } = require('./androidVendors');
const { projectGradle, maskComments } = require('./androidRepositories');

// Keep unrelated placeholders and dependencies. Re-running prebuild replaces only our block.
const start = '// jpush-react-native begin';
const end = '// jpush-react-native end';
function removeGeneratedBlock(source) {
  const block = /^\/\/ jpush-react-native begin[ \t]*\r?\n[\s\S]*?^\/\/ jpush-react-native end[ \t]*\r?$/m;
  if (/^\/\/ jpush-react-native begin[ \t]*\r?$/m.test(source) && !block.test(source)) {
    throw new Error('[jpush-react-native] Incomplete generated Gradle block');
  }
  return source.replace(block, '').trimEnd();
}

function literal(value) {
  return JSON.stringify(value).replace(/\$/g, '\\$');
}

// Keep a host's existing apply or plugins-DSL declaration, including its chosen version.
function hasAppliedPlugin(source, name) {
  const id = name.replace(/\./g, '\\.');
  const code = maskComments(source);
  const apply = new RegExp(String.raw`\bapply(?:\s+plugin\s*:|\s*\(\s*plugin\s*=)\s*["']${id}["']`);
  const declaration = new RegExp(String.raw`\bid\s*\(?\s*["']${id}["']`);
  return apply.test(code) || code.split('\n').some(line => declaration.test(line) && !/\bapply\s+false\b/.test(line));
}

module.exports = function withAndroid(config, props) {
  const vendors = resolveVendors(config, props);
  config = withProjectBuildGradle(config, mod => {
    mod.modResults.contents = projectGradle(mod.modResults.contents, mod.modRequest.projectRoot, vendors, mod.modResults.language);
    return mod;
  });
  config = withDangerousMod(config, ['android', async mod => {
    syncHuaweiFile(mod.modRequest.projectRoot, mod.modRequest.platformProjectRoot, vendors.huaweiFile);
    return mod;
  }]);
  config = withAppBuildGradle(config, mod => {
    const source = removeGeneratedBlock(mod.modResults.contents);
    const values = { JPUSH_APPKEY: props.appKey, JPUSH_CHANNEL: props.channel, ...vendors.placeholders };
    const lines = ['android {', '    defaultConfig {'];
    for (const [key, value] of Object.entries(values)) {
      lines.push('        manifestPlaceholders["' + key + '"] = ' + literal(value));
    }
    lines.push('    }', '}');
    if (vendors.dependencies.length) {
      lines.push('dependencies {', ...vendors.dependencies.map(dep => '    implementation(' + literal(dep) + ')'), '}');
    }
    const kt = mod.modResults.language === 'kt';
    if (vendors.huaweiFile && !hasAppliedPlugin(source, 'com.huawei.agconnect')) {
      lines.push(kt ? 'apply(plugin = "com.huawei.agconnect")' : 'apply plugin: "com.huawei.agconnect"');
    }
    if (kt && vendors.fcm && !hasAppliedPlugin(source, 'com.google.gms.google-services')) {
      lines.push('apply(plugin = "com.google.gms.google-services")');
    }
    mod.modResults.contents = source + '\n\n' + [start, ...lines, end].join('\n') + '\n';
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
