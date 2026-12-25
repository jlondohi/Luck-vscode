// Runs the two suites of extension tests in a VS Code that is already on the disk.
// It never downloads one, and each suite has its own temporary profile with Workspace Trust enabled.
// With the argument "real" it runs only the suite that starts the real command line of LUCK, and
// with "package" only the one that installs the package in its temporary profile.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Another version can be named to check the lowest one of `engines.vscode`.
const codeVersion = process.env.LUCK_TEST_CODE_VERSION ?? '1.151.1';
const suiteTimeoutMs = 180_000;
const root = fileURLToPath(new URL('..', import.meta.url));
const packageFile = path.join(root, 'luck-vscode.vsix');
const restrictedFolder = path.join(root, 'test', 'extension', 'restricted', 'workspace');

// LUCK_TEST_CODE names another copy of the same version; the tests check the version from inside.
const executable =
  process.env.LUCK_TEST_CODE ??
  (process.platform === 'win32'
    ? path.join(root, '.vscode-test', `vscode-win32-x64-archive-${codeVersion}`, 'Code.exe')
    : path.join(root, '.vscode-test', `vscode-linux-x64-${codeVersion}`, 'code'));

const userSettings = {
  'security.workspace.trust.enabled': true,
  'security.workspace.trust.emptyWindow': true,
  // Without the question, a folder that is not trusted opens in restricted mode.
  'security.workspace.trust.startupPrompt': 'never',
  'extensions.autoCheckUpdates': false,
  'extensions.autoUpdate': false,
  'telemetry.telemetryLevel': 'off',
  'update.mode': 'none'
};

// Only what the system, the user folders and the display need. The rest can hold secrets, and the
// variables of a VS Code terminal would change how the host starts.
const inheritedVariables = new Set(
  process.platform === 'win32'
    ? [
        'SYSTEMROOT', 'SYSTEMDRIVE', 'WINDIR', 'PATH', 'TEMP', 'TMP',
        'USERPROFILE', 'HOMEDRIVE', 'HOMEPATH', 'APPDATA', 'LOCALAPPDATA', 'PROGRAMDATA'
      ]
    : ['HOME', 'PATH', 'TMPDIR', 'LANG', 'LC_ALL', 'DISPLAY', 'WAYLAND_DISPLAY', 'XAUTHORITY', 'XDG_RUNTIME_DIR']
);

function baseEnvironment() {
  return Object.fromEntries(
    Object.entries(process.env).filter(([name]) =>
      inheritedVariables.has(process.platform === 'win32' ? name.toUpperCase() : name)
    )
  );
}

/** Starts VS Code with a new profile and returns its exit code; null when it was ended by force. */
async function runSuite(suite, { folder, variables = () => ({}), install } = {}) {
  const profile = mkdtempSync(path.join(tmpdir(), `luck-vscode-${suite}-`));
  try {
    mkdirSync(path.join(profile, 'user', 'User'), { recursive: true });
    writeFileSync(path.join(profile, 'user', 'User', 'settings.json'), JSON.stringify(userSettings));
    // The installed copy is tested with an empty extension under development, not with this repository.
    const developmentPath = install === undefined ? root : install(profile);
    const args = [
      ...(folder === undefined ? [] : [folder]),
      `--extensionDevelopmentPath=${developmentPath}`,
      `--extensionTestsPath=${path.join(root, 'out', 'test', 'extension', 'index.js')}`,
      `--user-data-dir=${path.join(profile, 'user')}`,
      `--extensions-dir=${path.join(profile, 'extensions')}`,
      ...(install === undefined ? ['--disable-extensions'] : []),
      '--disable-updates',
      '--disable-gpu',
      '--skip-welcome',
      '--skip-release-notes'
    ];
    return await new Promise((resolve, reject) => {
      const child = spawn(executable, args, {
        env: { ...baseEnvironment(), LUCK_TEST_SUITE: suite, LUCK_TEST_CODE_VERSION: codeVersion, ...variables(profile) },
        shell: false,
        stdio: 'inherit',
        timeout: suiteTimeoutMs,
        killSignal: 'SIGKILL'
      });
      child.once('error', reject);
      child.once('exit', resolve);
    });
  } finally {
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  }
}

assert.equal(userSettings['security.workspace.trust.enabled'], true, 'The profiles must enable Workspace Trust');
assert.ok(existsSync(executable), `VS Code ${codeVersion} was not found; it is not downloaded. Set LUCK_TEST_CODE.`);
assert.ok(
  existsSync(path.join(restrictedFolder, '.vscode', 'settings.json')),
  'The settings of the restricted workspace are missing'
);

/** Runs the real command line on the data source that the developer names, never on another one. */
async function runRealSuite() {
  const { LUCK_TEST_CLI: program = '', LUCK_TEST_DSN: dataSource = '', LUCK_TEST_SLOW_SQL: slowSql = '' } = process.env;
  assert.ok(path.isAbsolute(program) && existsSync(program), 'LUCK_TEST_CLI must be the path of the command line of LUCK');
  assert.ok(dataSource !== '', 'LUCK_TEST_DSN must name a data source for development, never one with real data');
  const real = await runSuite('real', { variables: (profile) => ({
    LUCK_TEST_CLI: program,
    LUCK_TEST_DSN: dataSource,
    LUCK_TEST_SLOW_SQL: slowSql,
    // LUCK keeps its settings here: the ones of the developer are not used or changed.
    [process.platform === 'win32' ? 'LOCALAPPDATA' : 'XDG_DATA_HOME']: path.join(profile, 'user')
  }) });
  console.log(`Real suite: exit code ${real}.${slowSql === '' ? ' The cancellation was skipped: set LUCK_TEST_SLOW_SQL.' : ''}`);
  return real === 0;
}

async function runSimulatedSuites() {
  // One after the other: a failure of the first does not hide the result of the second.
  const trusted = await runSuite('trusted');
  const restricted = await runSuite('restricted', { folder: restrictedFolder });
  console.log(`Trusted suite: exit code ${trusted}. Restricted suite: exit code ${restricted}.`);
  return trusted === 0 && restricted === 0;
}

/** Installs the package in the temporary profile and returns the folder of an empty extension. */
function installPackage(profile) {
  // On Windows the program files are in a folder with the name of the version.
  const base = path.dirname(executable);
  const cli = ['', ...readdirSync(base)]
    .map((folder) => path.join(base, folder, 'resources', 'app', 'out', 'cli.js'))
    .find((file) => existsSync(file));
  assert.ok(cli !== undefined, 'The command line of VS Code was not found');
  const result = spawnSync(
    executable,
    [
      cli,
      '--install-extension', packageFile,
      `--user-data-dir=${path.join(profile, 'user')}`,
      `--extensions-dir=${path.join(profile, 'extensions')}`
    ],
    { env: { ...baseEnvironment(), ELECTRON_RUN_AS_NODE: '1' }, shell: false, stdio: 'inherit', timeout: 60_000 }
  );
  assert.equal(result.status, 0, 'The package could not be installed');
  const empty = path.join(profile, 'empty');
  mkdirSync(empty);
  writeFileSync(
    path.join(empty, 'package.json'),
    JSON.stringify({ name: 'empty', publisher: 'luck-tests', version: '0.0.1', engines: { vscode: '*' } })
  );
  return empty;
}

async function runPackageSuite() {
  assert.ok(existsSync(packageFile), 'Create the package first: npm run package');
  const installed = await runSuite('package', { install: installPackage });
  console.log(`Package suite: exit code ${installed}.`);
  return installed === 0;
}

const modes = new Map([[undefined, runSimulatedSuites], ['real', runRealSuite], ['package', runPackageSuite]]);
const [mode] = process.argv.slice(2);
const runMode = modes.get(mode);
assert.ok(runMode !== undefined, 'The argument must be "real" or "package"');
process.exitCode = (await runMode()) ? 0 : 1;
