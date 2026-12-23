// Runs the two suites of extension tests in a VS Code that is already on the disk.
// It never downloads one, and each suite has its own temporary profile with Workspace Trust enabled.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const codeVersion = '1.151.1';
const suiteTimeoutMs = 180_000;
const root = fileURLToPath(new URL('..', import.meta.url));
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

/** Starts VS Code with a new profile and returns its exit code; null when it was ended by force. */
async function runSuite(suite, folder) {
  const profile = mkdtempSync(path.join(tmpdir(), `luck-vscode-${suite}-`));
  try {
    mkdirSync(path.join(profile, 'user', 'User'), { recursive: true });
    writeFileSync(path.join(profile, 'user', 'User', 'settings.json'), JSON.stringify(userSettings));
    const args = [
      ...(folder === undefined ? [] : [folder]),
      `--extensionDevelopmentPath=${root}`,
      `--extensionTestsPath=${path.join(root, 'out', 'test', 'extension', 'index.js')}`,
      `--user-data-dir=${path.join(profile, 'user')}`,
      `--extensions-dir=${path.join(profile, 'extensions')}`,
      '--disable-extensions',
      '--disable-updates',
      '--disable-gpu',
      '--skip-welcome',
      '--skip-release-notes'
    ];
    const environment = Object.fromEntries(
      Object.entries(process.env).filter(([name]) =>
        inheritedVariables.has(process.platform === 'win32' ? name.toUpperCase() : name)
      )
    );
    return await new Promise((resolve, reject) => {
      const child = spawn(executable, args, {
        env: { ...environment, LUCK_TEST_SUITE: suite, LUCK_TEST_CODE_VERSION: codeVersion },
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

// One after the other: a failure of the first does not hide the result of the second.
const trusted = await runSuite('trusted', undefined);
const restricted = await runSuite('restricted', restrictedFolder);
console.log(`Trusted suite: exit code ${trusted}. Restricted suite: exit code ${restricted}.`);
process.exitCode = trusted === 0 && restricted === 0 ? 0 : 1;
