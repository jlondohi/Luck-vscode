import * as assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { insertTemplate } from '../../src/commands/snippetCommands';
import { SimulatedLuck } from './simulatedLuck';
import { createTestServices, type TestServices } from './testServices';
import { answerWith, withWindow } from './windowAnswers';

describe('templates and assistants of LUCK', () => {
  let folder: string;
  let sqlFile: string;
  let executable: string;
  let luck: SimulatedLuck;
  let services: TestServices;

  beforeEach(async () => {
    folder = mkdtempSync(path.join(tmpdir(), 'luck snippets ñ-'));
    sqlFile = path.join(folder, 'report.sql');
    writeFileSync(sqlFile, 'select OLD from t;\n');
    executable = path.join(folder, process.platform === 'win32' ? 'Luck-cli.exe' : 'Luck');
    writeFileSync(executable, '');
    await vscode.workspace.getConfiguration('luck').update('executablePath', executable, vscode.ConfigurationTarget.Global);
    luck = new SimulatedLuck();
    services = createTestServices(luck);
    await services.dataSource.set('LUCK_DEMO');
  });

  afterEach(async () => {
    await vscode.commands.executeCommand('workbench.action.revertAndCloseActiveEditor');
    await vscode.workspace.getConfiguration('luck').update('executablePath', undefined, vscode.ConfigurationTarget.Global);
    services.dispose();
    await rm(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });

  async function openFile(selection: vscode.Selection): Promise<vscode.TextEditor> {
    const editor = await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(vscode.Uri.file(sqlFile)));
    editor.selection = selection;
    return editor;
  }

  const choose = (label: string) => answerWith((items: vscode.QuickPickItem[]) => items.find((item) => item.label === label));

  it('writes a template as it is, in place of the selection and in one step of undo', async () => {
    const { document } = await openFile(new vscode.Selection(0, 7, 0, 10));
    const list = choose('Row number');
    await withWindow({ showQuickPick: list.dialog }, async () => {
      assert.equal(await insertTemplate(services, document.uri), true);
    });
    assert.deepEqual((list.calls[0]?.[0] as vscode.QuickPickItem[]).map(({ label, detail }) => [label, detail]), [
      ['Row number', 'ROW_NUMBER() OVER ( ORDER BY {VAR})'], ['Drop', 'DROP TABLE {TABLE_NAME};']
    ]);
    assert.equal(document.getText().replaceAll('\r\n', '\n'), 'select ROW_NUMBER() OVER (\n  ORDER BY {VAR}) from t;\n');
    await vscode.commands.executeCommand('undo');
    assert.equal(document.getText().replaceAll('\r\n', '\n'), 'select OLD from t;\n');
    assert.equal(luck.runs.length, 0);
  });

  it('changes nothing without a choice, a list or a LUCK that can give it', async () => {
    const { document } = await openFile(new vscode.Selection(0, 0, 0, 0));
    await withWindow({ showQuickPick: answerWith(undefined).dialog }, async () => {
      assert.equal(await insertTemplate(services), false);
    });
    const messages = answerWith(undefined);
    await withWindow({
      showInformationMessage: messages.dialog, showErrorMessage: messages.dialog, showWarningMessage: messages.dialog
    }, async () => {
      luck.snippets = { schemaVersion: 1, templates: [], assistants: [] };
      assert.equal(await insertTemplate(services), false);
      luck.snippets = { schemaVersion: 2 };
      assert.equal(await insertTemplate(services), false);
      luck.help = luck.help.replace(' --list-snippets', '');
      writeFileSync(executable, 'older');
      assert.equal(await insertTemplate(services), false);
    });
    assert.deepEqual(messages.calls.map(([text]) => String(text).slice(0, 20)), ['There is nothing to ', 'LUCK could not give ', 'To use the templates']);
    assert.equal(document.isDirty, false);
  });
});
