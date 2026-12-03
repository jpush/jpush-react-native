const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { resolveVendors, syncHuaweiFile } = require('../plugin/androidVendors');
const { projectGradle } = require('../plugin/androidRepositories');

const all = {
  xiaomi: { appId: '1', appKey: 'MI-2' },
  meizu: { appId: 'MZ-3', appKey: '4' },
  oppo: { appId: '5', appKey: 'OP-6', appSecret: '7' },
  vivo: { appId: '8', appKey: '9' },
  honor: { appId: '10' },
  huawei: { agconnectServicesFile: './huawei.json' },
  fcm: true,
};
const config = { android: { googleServicesFile: './firebase.json' } };
const adapter = name => 'cn.jiguang.sdk.plugin:' + name + ':6.3.0';

test('each channel can be enabled independently, combined, or omitted', () => {
  for (const [name, value] of Object.entries(all)) {
    const r = resolveVendors(config, { [name]: value });
    assert.deepEqual(r.dependencies.filter(x => x.startsWith('cn.jiguang.')), [adapter(name)]);
    assert.deepEqual(resolveVendors(config, { [name]: false }).dependencies, []);
  }
  const combined = resolveVendors(config, all);
  assert.deepEqual(combined.dependencies.filter(x => x.startsWith('cn.jiguang.')).sort(),
    Object.keys(all).map(adapter).sort());
  assert.deepEqual(combined.placeholders, {
    XIAOMI_APPID: 'MI-1', XIAOMI_APPKEY: 'MI-2',
    MEIZU_APPID: 'MZ-3', MEIZU_APPKEY: 'MZ-4',
    OPPO_APPID: 'OP-5', OPPO_APPKEY: 'OP-6', OPPO_APPSECRET: 'OP-7',
    VIVO_APPID: '8', VIVO_APPKEY: '9', HONOR_APPID: '10',
  });
  assert.ok(combined.dependencies.includes('com.google.code.gson:gson:2.10.1'));
  assert.deepEqual(resolveVendors(config, {}).dependencies, []);
  assert.throws(() => resolveVendors({}, { fcm: true }), /googleServicesFile/);
  assert.throws(() => resolveVendors(config, { oppo: { appId: '5', appKey: '6' } }), /oppo.appSecret/);
  assert.throws(() => resolveVendors(config, { honor: true }), /options object for honor/);
  assert.throws(() => resolveVendors(config, { huawei: {} }), /agconnectServicesFile/);
});

function tempProject(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'expo-jpush-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}

test('Huawei and Honor repositories and inferred AGP versions are reversible', t => {
  const root = tempProject(t);
  const rn = path.join(root, 'node_modules', 'react-native');
  fs.mkdirSync(path.join(rn, 'gradle'), { recursive: true });
  fs.writeFileSync(path.join(rn, 'package.json'), '{"name":"react-native"}');
  fs.writeFileSync(path.join(rn, 'gradle/libs.versions.toml'), 'agp = "9.2.1"');
  const original = "buildscript {\n  repositories {\n    google()\n  }\n  dependencies {\n    classpath('com.android.tools.build:gradle')\n  }\n}\n" +
    "allprojects {\n  repositories {\n    mavenCentral()\n  }\n}\n";
  const opt = resolveVendors(config, all);
  const full = projectGradle(original, root, opt);
  assert.equal(projectGradle(full, root, opt), full);
  assert.match(full, /com.android.tools.build:gradle:9\.2\.1/);
  assert.equal((full.match(/com.huawei.agconnect:agcp:/g) || []).length, 1);
  const honor = projectGradle(full, root, { honor: true });
  assert.match(honor, /developer.hihonor.com/);
  assert.doesNotMatch(honor, /developer.huawei.com|jpush-agconnect-agp|agconnect:agcp/);
  assert.equal(projectGradle(honor, root, {}), original);
  const manual = original.replace('gradle\')', 'gradle:8.6.0\')').replace('    classpath(', '    classpath("com.huawei.agconnect:agcp:custom")\n    classpath(');
  const preserved = projectGradle(manual, root, opt);
  assert.equal((preserved.match(/agconnect:agcp:/g) || []).length, 1);
  assert.match(preserved, /gradle:8\.6\.0/);
  assert.equal(projectGradle(preserved, root, {}), manual);
});

test('commented Gradle examples do not suppress real vendor declarations', t => {
  const root = tempProject(t);
  const original = [
    '// buildscript { repositories { dependencies {',
    'buildscript { repositories { google() }',
    '  dependencies {',
    '    /* classpath("com.huawei.agconnect:agcp:old") */',
    '    classpath("com.android.tools.build:gradle:8.6.0")',
    '  }', '}',
    'allprojects { repositories { maven { url = uri("https://example.invalid/maven") } } }',
  ].join('\n');
  const opts = resolveVendors(config, all);
  const generated = projectGradle(original, root, opts);
  assert.ok(generated.includes('classpath("com.huawei.agconnect:agcp:1.9.1.301")'));
  assert.ok(generated.startsWith('// buildscript { repositories { dependencies {\n'));
  assert.equal(projectGradle(generated, root, {}), original);
});

test('adapter versions follow the native JPush library version', () => {
  const gradle = fs.readFileSync(path.join(__dirname, '../android/build.gradle'), 'utf8');
  const native = gradle.match(/cn\.jiguang\.sdk:jpush:([\d.]+)/)[1];
  for (const dep of resolveVendors(config, all).dependencies.filter(x => x.startsWith('cn.jiguang.'))) {
    assert.equal(dep.split(':')[2], native);
  }
});

test('Kotlin Gradle Firebase classpath is added only when Expo cannot generate it', () => {
  const root = 'buildscript {\n dependencies {\n }\n}\n';
  const options = resolveVendors(config, { fcm: true });
  assert.equal(projectGradle(root, '.', options, 'groovy'), root);
  const generated = projectGradle(root, '.', options, 'kt');
  assert.match(generated, /classpath\("com.google.gms:google-services:/);
  assert.equal(projectGradle(generated, '.', options, 'kt'), generated);
  assert.equal(projectGradle(generated, '.', {}, 'kt'), root);
  const declared = 'plugins { id("com.google.gms.google-services") version "4.4.4" apply false }';
  assert.equal(projectGradle(declared, '.', options, 'kt'), declared);
});

test('Huawei file updates or removes only the generated copy', t => {
  const root = tempProject(t), android = path.join(root, 'android');
  fs.mkdirSync(path.join(android, 'app'), { recursive: true });
  const dest = path.join(android, 'app/agconnect-services.json'), src = path.join(root, 'huawei.json');
  const apply = name => syncHuaweiFile(root, android, name);
  assert.throws(() => apply('huawei.json'), /not found/);
  fs.writeFileSync(src, 'invalid');
  assert.throws(() => apply('huawei.json'), /JSON object/);
  fs.writeFileSync(src, '{"app":1}');
  apply('huawei.json');
  fs.writeFileSync(src, '{"app":2}');
  apply('huawei.json');
  assert.equal(fs.readFileSync(dest, 'utf8'), '{"app":2}');
  apply(null);
  assert.equal(fs.existsSync(dest), false);
  fs.writeFileSync(dest, '{"host":3}');
  assert.throws(() => apply('huawei.json'), /differs/);
  apply(null);
  assert.equal(fs.readFileSync(dest, 'utf8'), '{"host":3}');
  // An already matching host-owned file is never adopted for deletion.
  fs.copyFileSync(src, dest);
  apply('huawei.json'); apply(null);
  assert.equal(fs.existsSync(dest), true);
  fs.unlinkSync(dest);
  apply('huawei.json');
  fs.writeFileSync(dest, '{"edited":true}');
  apply(null);
  assert.equal(fs.readFileSync(dest, 'utf8'), '{"edited":true}');
});
