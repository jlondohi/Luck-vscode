import * as assert from 'node:assert/strict';
import childProcess from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { createDataSourceStatus } from '../../src/commands/dataSourceCommands';
import { FakeRunner } from '../fakeRunner';
import { createTestServices } from './testServices';
import { withWindow } from './windowAnswers';

async function waitFor(condition: () => boolean): Promise<void> {
  while (!condition()) {
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

describe('activation', () => {
  let folder: string;
  let sqlFile: vscode.Uri;

  before(() => {
    folder = mkdtempSync(path.join(tmpdir(), 'luck activation ñ-'));
    sqlFile = vscode.Uri.file(path.join(folder, 'report.sql'));
    writeFileSync(sqlFile.fsPath, 'select 1;\n');
  });

  after(() => {
    rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });

  afterEach(async () => {
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
  });

  // It must be the first test: an extension cannot be deactivated.
  it('starts when a SQL file opens, without running anything', async () => {
    const extension = vscode.extensions.getExtension('JulianDLondono.luck-vscode');
    assert.ok(extension);
    assert.equal(extension.isActive, false);
    // A program that would be found and checked if something asked for it.
    const executable = path.join(folder, process.platform === 'win32' ? 'Luck-cli.exe' : 'Luck');
    writeFileSync(executable, '');
    const settings = vscode.workspace.getConfiguration('luck');
    await settings.update('executablePath', executable, vscode.ConfigurationTarget.Global);
    const starts: unknown[][] = [];
    const original = childProcess.spawn;
    const recorded = new Proxy(original, {
      apply: (...[, , args]: [unknown, unknown, unknown[]]) => {
        starts.push(args);
        throw new Error('No program can start in this test');
      }
    });
    Object.assign(childProcess, { spawn: recorded });
    try {
      await vscode.window.showTextDocument(sqlFile);
      await waitFor(() => extension.isActive);
      await new Promise((resolve) => setTimeout(resolve, 300));
      // It asks what the program can do, to read the parameters. The same check would see a run.
      await waitFor(() => starts.some(([program]) => program === executable));
      const options = starts.filter(([program]) => program === executable).map(([, args]) => (args as string[])[0] ?? '');
      assert.deepEqual(options.filter((option) => !['--help', '--list-params', '--list-statements'].includes(option)), []);
    } finally {
      Object.assign(childProcess, { spawn: original });
      await settings.update('executablePath', undefined, vscode.ConfigurationTarget.Global);
    }
  });

  it('registers what the manifest declares', async () => {
    const extension = vscode.extensions.getExtension('JulianDLondono.luck-vscode');
    assert.ok(extension);
    // Active since the first test. No command is used here: the panel of the log would take the focus.
    assert.equal(extension.isActive, true);
    const manifest = extension.packageJSON as { contributes: { commands: { command: string }[] } };
    const registered = await vscode.commands.getCommands(true);
    for (const { command } of manifest.contributes.commands) {
      assert.ok(registered.includes(command), command);
    }
  });

  it('shows the remembered data source while a SQL file is active', async () => {
    const runner = new FakeRunner();
    const services = createTestServices(runner);
    await services.dataSource.set('Ventas $(x)');
    await vscode.window.showTextDocument(sqlFile);
    let visible = false;
    const item = {
      text: '',
      show: () => {
        visible = true;
      },
      hide: () => {
        visible = false;
      },
      dispose: () => undefined
    };
    const createStatusBarItem = (): object => item;
    let status: vscode.Disposable | undefined;
    try {
      await withWindow({ createStatusBarItem }, () => {
        status = createDataSourceStatus(services);
        return Promise.resolve();
      });
      assert.equal(visible, true);
      assert.equal(item.text, '$(database) Ventas $ (x)');
      await vscode.commands.executeCommand('workbench.action.closeAllEditors');
      assert.equal(visible, false);
      assert.equal(runner.invocations.length, 0);
    } finally {
      status?.dispose();
      services.dispose();
    }
  });
});
