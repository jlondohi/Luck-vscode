import * as assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { FileRunner } from '../../src/commands/runCommands';
import { insertTemplate } from '../../src/commands/snippetCommands';
import { statement, summaryText } from '../fixtures';
import { listed, SimulatedLuck, valueOf } from './simulatedLuck';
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

  /** Runs an assistant, and returns what LUCK received: its text and its values. */
  async function runAssistant(label: string, values?: string): Promise<{ kind: string | undefined; text?: string; values?: unknown; inputs: unknown[][] }> {
    let text: string | undefined;
    let given: unknown;
    luck.onRun = (args, end) => {
      text = readFileSync(valueOf(args, '--path'), 'utf8');
      given = args.includes('--params-file') ? JSON.parse(readFileSync(valueOf(args, '--params-file'), 'utf8')) : undefined;
      const output = path.join(valueOf(args, '--output'), 'assistant-01.csv');
      mkdirSync(path.dirname(output), { recursive: true });
      writeFileSync(output, 'n\n3\n');
      writeFileSync(valueOf(args, '--summary'), summaryText(0, [statement({ output, rows: 1 })]));
      end(0);
    };
    const runner = new FileRunner(services, path.join(folder, 'storage'), undefined, () => Promise.resolve(false));
    const input = answerWith(values);
    let kind: string | undefined;
    await withWindow({ showQuickPick: choose(label).dialog, showInputBox: input.dialog, showInformationMessage: answerWith(undefined).dialog }, async () => {
      kind = (await runner.runAssistant())?.kind;
    });
    runner.dispose();
    const runs = path.join(folder, 'storage', 'runs');
    assert.deepEqual(existsSync(runs) ? readdirSync(runs) : [], []);
    return { kind, ...(text === undefined ? {} : { text }), values: given, inputs: input.calls };
  }

  it('runs an assistant on the table of the cursor, and shows its rows with its name', async () => {
    const { document } = await openFile(new vscode.Selection(0, 16, 0, 16));
    assert.deepEqual(await runAssistant('Count'), { kind: 'completed', text: 'SELECT COUNT(*) FROM t', values: undefined, inputs: [] });
    assert.deepEqual(services.results.shown?.map(({ title, table }) => [title, table?.rows]), [['Count: t', [['3']]]]);
    assert.equal(document.isDirty, false);
  });

  it('asks only for the values that the file does not have', async () => {
    await openFile(new vscode.Selection(0, 16, 0, 16));
    luck.parameters = ['{input}'];
    const asked = await runAssistant('Count by {input}', 'city');
    assert.equal(asked.kind, 'completed');
    assert.equal(asked.text, 'SELECT {input}, COUNT(1) FROM t GROUP BY 1');
    assert.deepEqual(asked.values, { '{input}': 'city' });
    assert.equal(asked.inputs.length, 1);
    services.edits.set(sqlFile, '{input}', 'region');
    const known = await runAssistant('Count by {input}');
    assert.deepEqual([known.values, known.inputs], [{ '{input}': 'region' }, []]);
  });

  it('runs nothing without a table, a value or an accepted warning, and hides the special ones', async () => {
    await openFile(new vscode.Selection(1, 0, 1, 0));
    assert.equal((await runAssistant('Count')).kind, undefined);
    assert.ok(vscode.window.activeTextEditor);
    vscode.window.activeTextEditor.selection = new vscode.Selection(0, 16, 0, 16);
    luck.parameters = ['{input}'];
    assert.equal((await runAssistant('Count by {input}')).kind, undefined);
    assert.equal((await runAssistant('Explain')).kind, undefined);
    luck.parameters = [];
    luck.statements = [listed(1, 1, { findings: ['delete-where'] })];
    const warning = answerWith(undefined);
    await withWindow({ showWarningMessage: warning.dialog }, async () => {
      assert.equal((await runAssistant('Count')).kind, undefined);
    });
    assert.equal(warning.calls.length, 1);
    assert.equal(luck.runs.length, 0);
  });

  it('gives the statement of the cursor to an assistant that asks for it, also when it is not saved', async () => {
    const editor = await openFile(new vscode.Selection(0, 0, 0, 0));
    await editor.edit((edit) => {
      edit.insert(new vscode.Position(0, 0), 'select 9;\n');
    });
    editor.selection = new vscode.Selection(1, 3, 1, 3);
    luck.statements = [listed(1, 1), { ...listed(2, 2), rangeEnd: { line: 2, column: 18 } }];
    luck.snippets = { schemaVersion: 1, templates: [], assistants: [{ name: 'Rows', kind: 'query', text: 'select count(*) from ({query}) q' }] };
    assert.equal((await runAssistant('Rows')).text, 'select count(*) from (select OLD from t) q');
    assert.equal(editor.document.isDirty, true);
  });
});
