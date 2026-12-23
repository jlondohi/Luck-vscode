// Runs the extension tests in a downloaded VS Code, isolated from the profile of the user.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runTests } from '@vscode/test-electron';

const root = fileURLToPath(new URL('..', import.meta.url));
const isolated = mkdtempSync(path.join(tmpdir(), 'luck-vscode-test-'));

// Inherited when the tests start from a VS Code terminal: they would change how the host starts.
for (const name of Object.keys(process.env)) {
  if (name === 'ELECTRON_RUN_AS_NODE' || name.startsWith('VSCODE_')) {
    delete process.env[name];
  }
}

try {
  await runTests({
    version: process.env.TEST_CODE_VERSION ?? 'stable',
    extensionDevelopmentPath: root,
    extensionTestsPath: path.join(root, 'out', 'test', 'extension', 'index.js'),
    launchArgs: [
      `--user-data-dir=${path.join(isolated, 'user')}`,
      `--extensions-dir=${path.join(isolated, 'extensions')}`,
      '--disable-extensions',
      '--disable-workspace-trust'
    ]
  });
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  rmSync(isolated, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
}
