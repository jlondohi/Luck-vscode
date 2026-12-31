import * as assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { selectDataSource } from '../../../src/commands/dataSourceCommands';
import { requireExecutable, selectExecutable } from '../../../src/commands/executableCommands';
import { openInLuck, openQueryInLuck } from '../../../src/commands/openInLuck';
import { selectParameterFile } from '../../../src/commands/parameterCommands';
import { FileRunner } from '../../../src/commands/runCommands';
import { insertTemplate } from '../../../src/commands/snippetCommands';
import { StatementReviews } from '../../../src/commands/statementReviews';
import { readExecutablePath, readExtraVariables } from '../../../src/configuration/extensionSettings';
import { FakeRunner } from '../../fakeRunner';
import { createTestServices } from '../testServices';

describe('restricted workspace', () => {
  it('is a folder without trust whose settings try to choose the program', async () => {
    assert.equal(vscode.workspace.isTrusted, false);
    const folder = vscode.workspace.workspaceFolders?.[0];
    assert.ok(folder);
    const settings = await vscode.workspace.fs.readFile(vscode.Uri.joinPath(folder.uri, '.vscode', 'settings.json'));
    assert.match(Buffer.from(settings).toString('utf8'), /"luck\.executablePath"/);
  });

  it('does not take the program or the variables from the project', () => {
    assert.equal(readExecutablePath(), '');
    assert.deepEqual(readExtraVariables(), []);
  });

  it('starts nothing from any command', async () => {
    const runner = new FakeRunner();
    const services = createTestServices(runner);
    try {
      assert.equal(await requireExecutable(services), undefined);
      assert.equal(await selectExecutable(services), undefined);
      assert.equal(await selectDataSource(services), undefined);
      await selectParameterFile(services);
      assert.equal(await openInLuck(services), false);
      assert.equal(await insertTemplate(services), false);
      const file = path.join(__dirname, 'must-not-exist');
      assert.equal(await openQueryInLuck(services, file, new StatementReviews(services)), false);
      assert.equal(await new FileRunner(services, file).runActiveFile(), undefined);
      assert.equal(await new FileRunner(services, file).runAssistant(), undefined);
      assert.equal(existsSync(file), false);
      assert.equal(runner.invocations.length + runner.windows.length, 0);
    } finally {
      services.dispose();
    }
  });
});
