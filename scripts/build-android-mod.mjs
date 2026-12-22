import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const ANDROID_DIR = path.join(ROOT_DIR, 'android');

const FILES_TO_PATCH = {
  capConfig: path.join(ROOT_DIR, 'capacitor.config.ts'),
  buildGradle: path.join(ANDROID_DIR, 'app', 'build.gradle'),
  stringsXml: path.join(ANDROID_DIR, 'app', 'src', 'main', 'res', 'values', 'strings.xml'),
};

const EXTRA_RESTORE_FILES = [
  path.join(ANDROID_DIR, 'app', 'src', 'main', 'assets', 'capacitor.config.json'),
  path.join(ANDROID_DIR, 'app', 'src', 'main', 'res', 'xml', 'config.xml'),
];

const SIGNED_APK_PATH = path.join(
  ANDROID_DIR,
  'app',
  'build',
  'outputs',
  'apk',
  'release',
  'app-release.apk'
);
const OUTPUT_MOD_APK_PATH = path.join(ROOT_DIR, 'LudoQueenMod.apk');
const KEYSTORE_PROPS_PATH = path.join(ANDROID_DIR, 'keystore.properties');

function resolveGradleEnv() {
  const env = { ...process.env };
  if (!env.JAVA_HOME && process.platform === 'win32') {
    const studioJbr = 'C:\\Program Files\\Android\\Android Studio\\jbr';
    if (fs.existsSync(path.join(studioJbr, 'bin', 'java.exe'))) {
      env.JAVA_HOME = studioJbr;
      env.PATH = `${path.join(studioJbr, 'bin')};${env.PATH || ''}`;
    }
  }
  return env;
}

function run(command, cwd = ROOT_DIR, env = process.env) {
  console.log(`\n> ${command}`);
  const result = spawnSync(command, {
    cwd,
    env,
    stdio: 'inherit',
    shell: true,
  });
  if (result.error) {
    throw result.error;
  }
  if (typeof result.status === 'number' && result.status !== 0) {
    throw new Error(`Command failed with exit code ${result.status}: ${command}`);
  }
}

function replaceRequired(content, pattern, replacement, label) {
  if (!pattern.test(content)) {
    throw new Error(`Expected pattern not found while patching ${label}: ${pattern}`);
  }
  return content.replace(pattern, replacement);
}

function main() {
  if (!fs.existsSync(KEYSTORE_PROPS_PATH)) {
    throw new Error(
      `Missing ${KEYSTORE_PROPS_PATH}. Cannot build a signed release LudoQueenMod.apk without the existing keystore.`
    );
  }

  // Snapshot all OG files in memory so we always restore cleanly even on failure
  const snapshots = new Map();
  for (const filePath of [...Object.values(FILES_TO_PATCH), ...EXTRA_RESTORE_FILES]) {
    if (fs.existsSync(filePath)) {
      snapshots.set(filePath, fs.readFileSync(filePath, 'utf8'));
    } else {
      snapshots.set(filePath, null);
    }
  }

  let buildSucceeded = false;

  try {
    // 1. Build frontend with VITE_MOD_BUILD=true (loads .env.mod)
    run('npm run build:mod', ROOT_DIR);

    // 2. Patch Capacitor & Android identifiers for side-by-side install
    let capConfig = snapshots.get(FILES_TO_PATCH.capConfig);
    capConfig = replaceRequired(
      capConfig,
      /appId:\s*'com\.ludoqueen\.app'/,
      "appId: 'com.ludoqueen.mod'",
      'capacitor.config.ts (appId)'
    );
    capConfig = replaceRequired(
      capConfig,
      /appName:\s*'Ludo Queen'/,
      "appName: 'Ludo Queen Mod'",
      'capacitor.config.ts (appName)'
    );
    fs.writeFileSync(FILES_TO_PATCH.capConfig, capConfig, 'utf8');

    let buildGradle = snapshots.get(FILES_TO_PATCH.buildGradle);
    buildGradle = replaceRequired(
      buildGradle,
      /applicationId\s+"com\.ludoqueen\.app"/,
      'applicationId "com.ludoqueen.mod"',
      'android/app/build.gradle (applicationId)'
    );
    fs.writeFileSync(FILES_TO_PATCH.buildGradle, buildGradle, 'utf8');

    let stringsXml = snapshots.get(FILES_TO_PATCH.stringsXml);
    stringsXml = replaceRequired(
      stringsXml,
      /<string name="app_name">Ludo Queen<\/string>/,
      '<string name="app_name">Ludo Queen Mod</string>',
      'strings.xml (app_name)'
    );
    stringsXml = replaceRequired(
      stringsXml,
      /<string name="title_activity_main">Ludo Queen<\/string>/,
      '<string name="title_activity_main">Ludo Queen Mod</string>',
      'strings.xml (title_activity_main)'
    );
    stringsXml = replaceRequired(
      stringsXml,
      /<string name="package_name">com\.ludoqueen\.app<\/string>/,
      '<string name="package_name">com.ludoqueen.mod</string>',
      'strings.xml (package_name)'
    );
    stringsXml = replaceRequired(
      stringsXml,
      /<string name="custom_url_scheme">com\.ludoqueen\.app<\/string>/,
      '<string name="custom_url_scheme">com.ludoqueen.mod</string>',
      'strings.xml (custom_url_scheme)'
    );
    fs.writeFileSync(FILES_TO_PATCH.stringsXml, stringsXml, 'utf8');

    // 3. Sync mod web bundle and config into Android project
    run('npx cap sync android', ROOT_DIR);

    // 4. Build signed release APK with the existing keystore
    // Skip lintVitalAnalyzeRelease so JDK 25 JBR builds don't crash inside AGP's older lint parser.
    const gradleCmd =
      process.platform === 'win32'
        ? 'gradlew.bat assembleRelease -x lintVitalRelease -x lintVitalAnalyzeRelease'
        : './gradlew assembleRelease -x lintVitalRelease -x lintVitalAnalyzeRelease';
    run(gradleCmd, ANDROID_DIR, resolveGradleEnv());

    if (!fs.existsSync(SIGNED_APK_PATH)) {
      throw new Error(`Expected signed release APK not found at ${SIGNED_APK_PATH}`);
    }

    fs.copyFileSync(SIGNED_APK_PATH, OUTPUT_MOD_APK_PATH);
    const sizeMb = (fs.statSync(OUTPUT_MOD_APK_PATH).size / (1024 * 1024)).toFixed(2);
    console.log(`\nCopied signed mod APK -> ${OUTPUT_MOD_APK_PATH} (${sizeMb} MB)`);
    buildSucceeded = true;
  } finally {
    // Restore OG config & Android source files immediately
    for (const [filePath, content] of snapshots.entries()) {
      if (content === null) {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      } else {
        fs.writeFileSync(filePath, content, 'utf8');
      }
    }

    // Restore dist/ and Android synced web assets back to OG defaults
    try {
      run('npm run build', ROOT_DIR);
      run('npx cap sync android', ROOT_DIR);
    } catch (restoreErr) {
      console.error('Warning: failed to restore OG dist/android sync cleanly:', restoreErr);
      if (buildSucceeded) throw restoreErr;
    }
  }
}

try {
  main();
} catch (err) {
  console.error('\nMod Android build failed:', err instanceof Error ? err.message : err);
  process.exit(1);
}
