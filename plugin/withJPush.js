const { createRunOncePlugin, withEntitlementsPlist, withInfoPlist } = require('expo/config-plugins');
const withAndroid = require('./withAndroid');
const withIOS = require('./withIOS');
const pkg = require('../package.json');

function requiredString(value, key) {
  if (typeof value !== 'string' || !value.trim() || /[\x00-\x1f\x7f]/.test(value)) {
    throw new Error('[jpush-react-native] Expected a non-empty single-line string for ' + key);
  }
  return value.trim();
}

function withJPush(config, props = {}) {
  const appKey = requiredString(props.appKey, 'appKey');
  const channel = requiredString(props.channel ?? 'developer-default', 'channel');
  const environment = props.iosPushEnvironment ?? 'development';
  if (!['development', 'production'].includes(environment)) {
    throw new Error('[jpush-react-native] iosPushEnvironment must be development or production');
  }
  let xiaomi;
  if (props.xiaomi != null) {
    xiaomi = {
      appId: requiredString(props.xiaomi.appId, 'xiaomi.appId'),
      appKey: requiredString(props.xiaomi.appKey, 'xiaomi.appKey'),
    };
  }
  config = withAndroid(config, { appKey, channel, xiaomi });
  config = withInfoPlist(config, mod => {
    mod.modResults.JPushExpo = { appKey, channel, production: environment === 'production' };
    return mod;
  });
  config = withEntitlementsPlist(config, mod => {
    mod.modResults['aps-environment'] = environment;
    return mod;
  });
  return withIOS(config);
}

module.exports = createRunOncePlugin(withJPush, pkg.name, pkg.version);
