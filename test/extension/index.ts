import * as assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import * as path from 'node:path';
import Mocha from 'mocha';
import * as vscode from 'vscode';

/**
 * Entry point that VS Code calls inside the Extension Development Host.
 *
 * LUCK_TEST_SUITE chooses the tests: `restricted` needs a window with a folder that is not
 * trusted, and `trusted` a trusted window. `real` is also trusted, and starts the real command
 * line of LUCK, and `package` checks the installed package; both run only when they are asked for.
 * A window with the wrong trust fails, so that a run
 * with the trust disabled never counts as a check of the restricted mode.
 */
export async function run(): Promise<void> {
  const suite = process.env['LUCK_TEST_SUITE'];
  assert.ok(
    suite === 'trusted' || suite === 'restricted' || suite === 'real' || suite === 'package',
    'LUCK_TEST_SUITE must be trusted, restricted, real or package'
  );
  assert.equal(vscode.version, process.env['LUCK_TEST_CODE_VERSION'], 'Unexpected version of VS Code');
  assert.equal(vscode.workspace.getConfiguration('security.workspace.trust').get('enabled'), true);
  assert.equal(vscode.workspace.isTrusted, suite !== 'restricted', `The window does not fit the ${suite} suite`);

  const folder = suite === 'trusted' ? __dirname : path.join(__dirname, suite);
  const files = readdirSync(folder).filter((file) => file.endsWith('.test.js'));
  assert.ok(files.length > 0, 'No extension tests were found');
  const mocha = new Mocha({ timeout: suite === 'real' ? 60_000 : 30_000, forbidOnly: true });
  for (const name of files) {
    mocha.addFile(path.join(folder, name));
  }
  await new Promise<void>((resolve, reject) => {
    mocha.run((failures) => {
      if (failures > 0) {
        reject(new Error(`${failures} extension tests failed`));
      } else {
        resolve();
      }
    });
  });
}
