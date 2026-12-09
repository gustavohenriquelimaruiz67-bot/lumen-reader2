#!/usr/bin/env node
// Non-interactive APK build, meant to be run by an IDE assistant (Code Assist,
// Gemini, Claude, etc.) or by hand. Every step prints what it does and exits
// with a specific code, so the caller can tell what went wrong.
//
//   node scripts/build-apk.mjs            local build with Gradle (needs JDK 17 + Android SDK)
//   node scripts/build-apk.mjs --cloud    build on EAS (needs `eas login`, no local SDK)
//   node scripts/build-apk.mjs --clean    regenerate android/ before building (local only)
//   node scripts/build-apk.mjs --skip-check   do not run `npm run check` first
//
// Output: dist/lumen-reader.apk (local) — EAS prints its own download link (cloud).
//
// Exit codes:
//   0 ok · 10 Node too old · 11 JDK missing or not 17+ · 12 Android SDK missing
//   20 dependencies missing (run npm install) · 21 verify/typecheck failed
//   30 prebuild failed · 31 Gradle failed · 32 APK not found after build
//   40 EAS CLI missing or failed
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = new Set(process.argv.slice(2));
const CLOUD = args.has('--cloud');
const CLEAN = args.has('--clean');
const SKIP_CHECK = args.has('--skip-check');
const WIN = process.platform === 'win32';
const NPM = WIN ? 'npm.cmd' : 'npm';
const NPX = WIN ? 'npx.cmd' : 'npx';

const log = (m) => console.log(`\n==> ${m}`);
const die = (code, m) => {
  console.error(`\nERRO (${code}): ${m}`);
  process.exit(code);
};

function run(cmd, cmdArgs, opts = {}) {
  const shell = WIN && /\.(cmd|bat)$/i.test(cmd);
  const r = spawnSync(cmd, cmdArgs, { cwd: ROOT, stdio: 'inherit', shell, ...opts });
  return r.status ?? (r.error ? 1 : 0);
}

function capture(cmd, cmdArgs) {
  const r = spawnSync(cmd, cmdArgs, { cwd: ROOT, encoding: 'utf8', shell: WIN });
  if (r.error) return null;
  return `${r.stdout ?? ''}${r.stderr ?? ''}`;
}

/* ------------------------------------------------------------ prerequisites */

const major = Number(process.versions.node.split('.')[0]);
if (major < 20) die(10, `Node ${process.versions.node} é antigo. Instale Node 20+ (recomendado 22 LTS).`);

if (!fs.existsSync(path.join(ROOT, 'node_modules', 'expo'))) {
  die(20, 'node_modules/ não existe. Rode primeiro: npm install && npx expo install --fix');
}

if (!SKIP_CHECK) {
  log('Verificação estática e tipos (npm run check)');
  if (run(NPM, ['run', 'check']) !== 0) die(21, 'npm run check falhou. Corrija os erros acima ou use --skip-check para ignorar.');
}

/* ------------------------------------------------------------------ cloud */

if (CLOUD) {
  log('Build na nuvem (EAS, perfil preview = APK)');
  if (capture(WIN ? 'eas.cmd' : 'eas', ['--version']) === null) {
    die(40, 'EAS CLI não encontrado. Instale com: npm install -g eas-cli && eas login');
  }
  const status = run(WIN ? 'eas.cmd' : 'eas', ['build', '-p', 'android', '--profile', 'preview', '--non-interactive', '--wait']);
  if (status !== 0) die(40, 'EAS build falhou. Veja o log acima; se pedir login, rode: eas login');
  console.log('\nBuild concluído. O link de download do APK aparece na saída acima.');
  process.exit(0);
}

/* ------------------------------------------------------------------ local */

const javaOut = capture('java', ['-version']);
if (javaOut === null) die(11, 'Java não encontrado. Instale o JDK 17 e defina JAVA_HOME.');
const jm = javaOut.match(/version "(\d+)/);
const javaMajor = jm ? Number(jm[1]) : 0;
if (javaMajor < 17) die(11, `Java ${javaMajor} encontrado; o Gradle do Expo precisa do JDK 17 ou mais novo.`);

const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || defaultSdk();
function defaultSdk() {
  const candidates = WIN
    ? [path.join(os.homedir(), 'AppData', 'Local', 'Android', 'Sdk')]
    : [path.join(os.homedir(), 'Android', 'Sdk'), path.join(os.homedir(), 'Library', 'Android', 'sdk')];
  return candidates.find((c) => fs.existsSync(c));
}
const localProps = path.join(ROOT, 'android', 'local.properties');
const hasLocalProps = fs.existsSync(localProps) && /sdk\.dir=/.test(fs.readFileSync(localProps, 'utf8'));
if (!sdk && !hasLocalProps) {
  die(12, 'Android SDK não encontrado. Instale pelo Android Studio (SDK Manager) e defina ANDROID_HOME.');
}

if (CLEAN || !fs.existsSync(path.join(ROOT, 'android', 'gradlew'))) {
  log('Gerando a pasta android/ (expo prebuild)');
  const args2 = ['expo', 'prebuild', '--platform', 'android', '--no-install'];
  if (CLEAN) args2.push('--clean');
  if (run(NPX, args2) !== 0) die(30, 'expo prebuild falhou. Veja o erro acima.');
}

if (sdk && !hasLocalProps) {
  // Gradle needs to know where the SDK is; write it the same way Android Studio does.
  const escaped = sdk.replace(/\\/g, '\\\\').replace(/:/g, '\\:');
  fs.writeFileSync(localProps, `sdk.dir=${escaped}\n`);
}

const gradlew = path.join(ROOT, 'android', WIN ? 'gradlew.bat' : 'gradlew');
if (!WIN) {
  try {
    fs.chmodSync(gradlew, 0o755);
  } catch {
    /* ignore */
  }
}

log('Compilando o APK de release com Gradle (a primeira vez baixa muitas dependências)');
const gradleStatus = spawnSync(gradlew, ['assembleRelease', '--no-daemon'], {
  cwd: path.join(ROOT, 'android'),
  stdio: 'inherit',
  shell: WIN,
}).status;
if (gradleStatus !== 0) die(31, 'Gradle falhou. Veja o log acima (procure por "FAILURE:").');

const outDir = path.join(ROOT, 'android', 'app', 'build', 'outputs', 'apk', 'release');
const apks = fs.existsSync(outDir) ? fs.readdirSync(outDir).filter((f) => f.endsWith('.apk')) : [];
if (!apks.length) die(32, `Nenhum APK em ${outDir}.`);

const dist = path.join(ROOT, 'dist');
fs.mkdirSync(dist, { recursive: true });
const dest = path.join(dist, 'lumen-reader.apk');
fs.copyFileSync(path.join(outDir, apks[0]), dest);
console.log(`\nAPK pronto: ${dest}`);
console.log('Instale no aparelho com: adb install -r dist/lumen-reader.apk  (ou copie o arquivo para o celular)');
