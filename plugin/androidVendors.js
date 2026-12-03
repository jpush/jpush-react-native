const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const adapterVersion = '6.3.0';
const placeholderChannels = {
  xiaomi: { prefix: 'MI-', fields: ['appId', 'appKey'] },
  meizu: { prefix: 'MZ-', fields: ['appId', 'appKey'] },
  oppo: { prefix: 'OP-', fields: ['appId', 'appKey', 'appSecret'] },
  vivo: { prefix: '', fields: ['appId', 'appKey'] },
  honor: { prefix: '', fields: ['appId'] },
};

function requiredString(value, key) {
  if (typeof value !== 'string' || !value.trim() || /[\x00-\x1f\x7f]/.test(value)) {
    throw new Error('[jpush-react-native] Expected a non-empty single-line string for ' + key);
  }
  return value.trim();
}

function options(props, channel) {
  const value = props[channel];
  if (value == null || value === false) return null;
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('[jpush-react-native] Expected an options object for ' + channel);
  }
  return value;
}

function resolveVendors(config, props) {
  const dependencies = [];
  const placeholders = {};
  for (const [channel, { fields, prefix }] of Object.entries(placeholderChannels)) {
    const value = options(props, channel);
    if (!value) continue;
    dependencies.push('cn.jiguang.sdk.plugin:' + channel + ':' + adapterVersion);
    for (const field of fields) {
      const key = (channel + '_' + field).toUpperCase();
      const text = requiredString(value[field], channel + '.' + field);
      placeholders[key] = prefix && !text.startsWith(prefix) ? prefix + text : text;
    }
  }
  if (props.oppo) {
    dependencies.push('com.google.code.gson:gson:2.10.1', 'androidx.annotation:annotation:1.1.0');
  }
  const hw = options(props, 'huawei');
  const huaweiFile = hw && requiredString(hw.agconnectServicesFile, 'huawei.agconnectServicesFile');
  if (huaweiFile) dependencies.push('cn.jiguang.sdk.plugin:huawei:' + adapterVersion);
  if (props.fcm != null && typeof props.fcm !== 'boolean') {
    throw new Error('[jpush-react-native] fcm must be true or false');
  }
  if (props.fcm) {
    // Expo owns the Google Services plugin and JSON, which other Firebase modules may also need.
    requiredString(config.android?.googleServicesFile, 'expo.android.googleServicesFile (required for FCM)');
    dependencies.push('cn.jiguang.sdk.plugin:fcm:' + adapterVersion);
  }
  return { dependencies, placeholders, huaweiFile, honor: Boolean(props.honor), fcm: props.fcm === true };
}

const digest = data => crypto.createHash('sha256').update(data).digest('hex');

function syncHuaweiFile(projectRoot, platformRoot, file) {
  const dest = path.join(platformRoot, 'app', 'agconnect-services.json');
  const stamp = path.join(platformRoot, 'app', '.jpush-agconnect.sha256');
  const owned = fs.existsSync(stamp) ? fs.readFileSync(stamp, 'utf8').trim() : null;
  if (!file && !owned) return;
  const current = fs.existsSync(dest) ? digest(fs.readFileSync(dest)) : null;
  if (!file) {
    if (current && current === owned) fs.unlinkSync(dest);
    fs.rmSync(stamp, { force: true });
    return;
  }
  const source = path.resolve(projectRoot, file);
  if (!fs.existsSync(source)) throw new Error('[jpush-react-native] Huawei configuration file not found: ' + file);
  const data = fs.readFileSync(source);
  let json;
  try {
    json = JSON.parse(data.toString('utf8').replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('[jpush-react-native] Expected a JSON object in ' + file);
  }
  if (!json || typeof json !== 'object' || Array.isArray(json)) {
    throw new Error('[jpush-react-native] Expected a JSON object in ' + file);
  }
  if (current && fs.realpathSync(source) === fs.realpathSync(dest)) {
    fs.rmSync(stamp, { force: true });
    return;
  }
  const next = digest(data);
  if (next === current) {
    if (owned && owned !== next) fs.writeFileSync(stamp, next);
    return;
  }
  if (current && current !== owned) {
    throw new Error('[jpush-react-native] android/app/agconnect-services.json differs from the configured file. Reconcile the two files before prebuild.');
  }
  fs.writeFileSync(dest, data);
  fs.writeFileSync(stamp, next);
}

module.exports = { requiredString, resolveVendors, syncHuaweiFile };
