const fs = require('node:fs');
const path = require('node:path');

const huaweiRepo = 'https://developer.huawei.com/repo/';
const honorRepo = 'https://developer.hihonor.com/repo';
const agcp = 'com.huawei.agconnect:agcp:1.9.1.301';
const groupBlock = /\r?\n[ \t]*\/\/ jpush-vendors begin ([a-z-]+)[ \t]*\r?\n[\s\S]*?^[ \t]*(?:\/\/ jpush-vendors end \1[ \t]*(?=\r?$)|\/\* jpush-vendors end \1 \*\/)/gm;

// Mask comments without changing offsets or treating URLs inside quoted strings as comments.
function maskComments(source) {
  return source.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\/[^\r\n]*|\/\*[\s\S]*?\*\//g,
    part => part.startsWith('/') ? part.replace(/[^\r\n]/g, ' ') : part);
}

function repository(url, group) {
  return 'maven { url = uri("' + url + '"); content { includeGroupByRegex("' + group + '") } }';
}

function insert(source, anchor, key, lines) {
  if (!lines.length) return source;
  const match = anchor.exec(maskComments(source));
  if (!match) throw new Error('[jpush-react-native] Cannot locate ' + key + ' in project build.gradle');
  const offset = match.index + match[0].length;
  // A line comment would hide the host's code if its repositories block is inline.
  const end = /^[ \t]*\r?\n/.test(source.slice(offset))
    ? '// jpush-vendors end ' + key : '/* jpush-vendors end ' + key + ' */';
  const block = ['// jpush-vendors begin ' + key, ...lines, end]
    .map(line => '        ' + line).join('\n');
  return source.slice(0, offset) + '\n' + block + source.slice(offset);
}

function projectGradle(source, projectRoot, { huaweiFile, honor, fcm }, language = 'groovy') {
  // Remove only the entries we generated, including an AGP version inferred on a previous run.
  source = source.replace(groupBlock, '').replace(
    /(['"])com\.android\.tools\.build:gradle:[\w.+-]+\1 \/\* jpush-agconnect-agp \*\//g,
    (_, quote) => quote + 'com.android.tools.build:gradle' + quote
  );
  if (/^[ \t]*\/\/ jpush-vendors (?:begin|end) /m.test(source)) {
    throw new Error('[jpush-react-native] Incomplete generated vendor repository block');
  }
  const googleForKotlin = fcm && language === 'kt';
  if (!huaweiFile && !honor && !googleForKotlin) return source;
  const repos = [];
  if (huaweiFile) repos.push(repository(huaweiRepo, 'com[.]huawei([.].*)?'));
  if (honor) repos.push(repository(honorRepo, 'com[.](hihonor|honor)([.].*)?'));
  const rootRepos = /(\ballprojects\s*\{\s*repositories\s*\{)/;
  source = insert(source, rootRepos, 'project-repositories', repos);
  const classpaths = [];
  const active = maskComments(source);
  const huaweiPlugin = /\bid\s*\(?\s*['"]com\.huawei\.agconnect['"]/.test(active);
  if (huaweiFile && !huaweiPlugin) {
    source = insert(source, /(\bbuildscript\s*\{[\s\S]*?\brepositories\s*\{)/,
      'build-repositories', [repository(huaweiRepo, 'com[.]huawei([.].*)?')]);
    if (!/['"]com\.huawei\.agconnect:agcp:/.test(active)) classpaths.push('classpath("' + agcp + '")');
  }
  // Expo configures google-services.json for both languages, but adds Gradle plugins only for Groovy.
  const googlePlugin = /\bid\s*\(?\s*['"]com\.google\.gms\.google-services['"]/.test(active);
  if (googleForKotlin && !googlePlugin && !/['"]com\.google\.gms:google-services:/.test(active)) {
    classpaths.push('classpath("com.google.gms:google-services:4.4.4")');
  }
  source = insert(source, /(\bbuildscript\s*\{[\s\S]*?\bdependencies\s*\{)/,
    'build-dependencies', classpaths);
  if (!huaweiFile) return source;
  // AGConnect reads the declared Android Gradle Plugin version. Expo lets RN supply it transitively.
  const match = /(\bclasspath\s*\(?\s*)(['"])com\.android\.tools\.build:gradle\2/.exec(maskComments(source));
  if (!match) return source;
  const rn = path.dirname(require.resolve('react-native/package.json', { paths: [projectRoot] }));
  const toml = fs.readFileSync(path.join(rn, 'gradle', 'libs.versions.toml'), 'utf8');
  const version = /^\s*agp\s*=\s*["']([\w.+-]+)["']/m.exec(toml);
  if (!version) throw new Error('[jpush-react-native] Cannot resolve React Native AGP version for Huawei');
  const end = match.index + match[0].length - 1;
  return source.slice(0, end) + ':' + version[1] + match[2] + ' /* jpush-agconnect-agp */' + source.slice(end + 1);
}

module.exports = { projectGradle, maskComments };
