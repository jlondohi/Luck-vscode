import * as assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { openInLuck, openQueryInLuck } from '../../src/commands/openInLuck';
import { StatementReviews } from '../../src/commands/statementReviews';
import { listed, SimulatedLuck } from './simulatedLuck';
import { createTestServices, type TestServices } from './testServices';
import { answerWith, withWindow } from './windowAnswers';

describe('files and queries in the window of LUCK', () => {
  let folder: string;
  let sqlFile: string;
  let luck: SimulatedLuck;
  let services: TestServices;

  beforeEach(async () => {
    folder = mkdtempSync(path.join(tmpdir(), 'luck open ñ-'));
    sqlFile = path.join(folder, 'my report & 100%.sql');
    writeFileSync(sqlFile, 'select 1;\n');
    const executable = path.join(folder, process.platform === 'win32' ? 'Luck-cli.exe' : 'Luck');
    writeFileSync(executable, '');
    if (process.platform === 'win32') {
      writeFileSync(path.join(folder, 'Luck.exe'), '');
    }
    await vscode.workspace.getConfiguration('luck').update('executablePath', executable, vscode.ConfigurationTarget.Global);
    luck = new SimulatedLuck();
    services = createTestServices(luck);
  });

  afterEach(async () => {
    await vscode.commands.executeCommand('workbench.action.revertAndCloseActiveEditor');
    await vscode.workspace.getConfiguration('luck').update('executablePath', undefined, vscode.ConfigurationTarget.Global);
    services.dispose();
    await rm(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });

  async function openFile(): Promise<vscode.TextEditor> {
    return vscode.window.showTextDocument(await vscode.workspace.openTextDocument(vscode.Uri.file(sqlFile)));
  }

  it('gives only the file to the program with a window, and runs nothing', async () => {
    const { document } = await openFile();
    assert.equal(await openInLuck(services, document.uri), true);
    // The window was already open: this process ends at once.
    luck.onOpen = () => Promise.resolve({ isOpen: false, code: 0 });
    assert.equal(await openInLuck(services), true);
    assert.equal(luck.windows.length, 2);
    for (const { executable, args } of luck.windows) {
      assert.equal(path.basename(executable), process.platform === 'win32' ? 'Luck.exe' : 'Luck');
      assert.deepEqual(args, [document.uri.fsPath]);
    }
    assert.equal(luck.runs.length, 0);
  });

  it('saves the changes only when the user accepts', async () => {
    const editor = await openFile();
    await editor.edit((edit) => {
      edit.insert(new vscode.Position(0, 0), '-- new\n');
    });
    const refused = answerWith(undefined);
    await withWindow({ showWarningMessage: refused.dialog }, async () => {
      assert.equal(await openInLuck(services), false);
    });
    assert.deepEqual(refused.calls[0]?.slice(1), [{ modal: true }, 'Save and Open']);
    assert.equal(luck.windows.length, 0);
    assert.equal(readFileSync(sqlFile, 'utf8'), 'select 1;\n');
    await withWindow({ showWarningMessage: answerWith('Save and Open').dialog }, async () => {
      assert.equal(await openInLuck(services), true);
    });
    assert.equal(readFileSync(sqlFile, 'utf8'), '-- new\nselect 1;\n');
    assert.equal(luck.windows.length, 1);
  });

  it('tells when LUCK is older or could not open the file', async () => {
    await openFile();
    const errors = answerWith(undefined);
    await withWindow({ showErrorMessage: errors.dialog }, async () => {
      luck.onOpen = () => Promise.resolve({ isOpen: false, code: 2 });
      assert.equal(await openInLuck(services), false);
      luck.onOpen = () => Promise.reject(new Error('EACCES'));
      assert.equal(await openInLuck(services), false);
    });
    assert.match(String(errors.calls[0]?.[0]), /ended without opening .*\(exit code 2\)/);
    assert.match(String(errors.calls[1]?.[0]), /^LUCK could not be started/);

    // Another file of the program: the answers of the first one are remembered.
    luck.help = luck.help.replace(' --version', '');
    writeFileSync(path.join(folder, process.platform === 'win32' ? 'Luck-cli.exe' : 'Luck'), 'older');
    const warnings = answerWith(undefined);
    await withWindow({ showWarningMessage: warnings.dialog }, async () => {
      assert.equal(await openInLuck(services), false);
    });
    assert.match(String(warnings.calls[0]?.[0]), /1\.4\.0 or later/);
    assert.equal(luck.windows.length, 2);
  });

  it('gives the statement of the screen to a new tab, without a file and without saving', async () => {
    await services.dataSource.set('LUCK_DEMO');
    const editor = await openFile();
    await editor.edit((edit) => {
      edit.insert(new vscode.Position(0, 0), "select 'niño 😀';\n");
    });
    editor.selection = new vscode.Selection(0, 3, 0, 3);
    luck.statements = [{ ...listed(1, 1), rangeEnd: { line: 1, column: 17 } }, listed(2, 2)];
    const reviews = new StatementReviews(services);
    const open = () => openQueryInLuck(services, path.join(folder, 'storage'), reviews);
    assert.equal(await open(), true);
    assert.equal(editor.document.isDirty, true);
    const [window] = luck.windows;
    assert.deepEqual([window?.args, window?.input], [['--new-tab-from-stdin'], "select 'niño 😀'"]);

    const warnings = answerWith(undefined);
    await withWindow({ showWarningMessage: warnings.dialog, showInformationMessage: warnings.dialog }, async () => {
      luck.onOpen = () => Promise.resolve({ isOpen: false, code: 1 });
      assert.equal(await open(), false);
      editor.selection = new vscode.Selection(2, 0, 2, 0);
      assert.equal(await open(), false);
      luck.help = luck.help.replace(' --new-tab-from-stdin', '');
      writeFileSync(path.join(folder, process.platform === 'win32' ? 'Luck-cli.exe' : 'Luck'), 'older');
      assert.equal(await open(), false);
    });
    assert.deepEqual(warnings.calls.map(([text]) => String(text).slice(0, 26)), [
      'The LUCK that is open is a', 'There is no statement wher', 'To open a query in LUCK fr'
    ]);
    assert.equal(luck.windows.length, 2);
    reviews.dispose();
  });
});
