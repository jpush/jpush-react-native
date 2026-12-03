const { createRunOncePlugin, withEntitlementsPlist, withInfoPlist } = require('expo/config-plugins');
const withAndroid = require('./withAndroid');
const withIOS = require('./withIOS');
const { requiredString } = require('./androidVendors');
const pkg = require('../package.json');

function withJPush(config, props = {}) {
  const appKey = requiredString(props.appKey, 'appKey');
  const channel = requiredString(props.channel ?? 'developer-default', 'channel');
  const environment = props.iosPushEnvironment ?? 'development';
  if (!['development', 'production'].includes(environment)) {
    throw new Error('[jpush-react-native] iosPushEnvironment must be development or production');
  }
  config = withAndroid(config, { ...props, appKey, channel });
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
