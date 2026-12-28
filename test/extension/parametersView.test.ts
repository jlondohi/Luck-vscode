import * as assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { ParametersView } from '../../src/commands/parametersView';
import { toParameterText } from '../../src/commands/parameterValues';
import { FileRunner } from '../../src/commands/runCommands';
import { saveExecutablePath } from '../../src/configuration/extensionSettings';
import { statement, summaryText } from '../fixtures';
import { SimulatedLuck, valueOf } from './simulatedLuck';
import { createTestServices, type TestServices } from './testServices';
import { answerWith, withWindow } from './windowAnswers';

describe('view of the parameters', () => {
  let folder: string;
  let storage: string;
  let sqlFile: string;
  let luck: SimulatedLuck;
  let services: TestServices;
  let view: ParametersView;
  let tree: { visible: boolean; message: string | undefined };
  let commands: Map<string, (...args: unknown[]) => Promise<void> | undefined>;

  beforeEach(async () => {
    folder = mkdtempSync(path.join(tmpdir(), 'luck view ñ-'));
    storage = path.join(folder, 'storage');
    writeFileSync(path.join(folder, 'report.sql'), 'select {a};\n');
    const executable = path.join(folder, process.platform === 'win32' ? 'Luck-cli.exe' : 'Luck');
    writeFileSync(executable, '');
    await saveExecutablePath(executable);
    luck = new SimulatedLuck();
    luck.parameters = ['{a}', '{b=1}'];
    services = createTestServices(luck);
    await services.dataSource.set('LUCK_DEMO');
    const { document } = await vscode.window.showTextDocument(vscode.Uri.file(path.join(folder, 'report.sql')));
    sqlFile = document.uri.fsPath;

    const nothing = new vscode.Disposable(() => undefined);
    const fakeTree = { visible: true, message: undefined, onDidChangeVisibility: () => nothing, dispose: () => undefined };
    tree = fakeTree;
    commands = new Map();
    // The extension under test already registered the real ones.
    const { registerCommand } = vscode.commands;
    Object.assign(vscode.commands, {
      registerCommand: (name: string, run: (...args: unknown[]) => Promise<void>) => {
        commands.set(name, run);
        return nothing;
      }
    });
    try {
      await withWindow({ createTreeView: () => fakeTree }, () => {
        view = new ParametersView(services, storage);
        return Promise.resolve();
      });
    } finally {
      Object.assign(vscode.commands, { registerCommand });
    }
    await view.refresh();
  });

  afterEach(async () => {
    view.dispose();
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
    await vscode.workspace.getConfiguration('luck').update('executablePath', undefined, vscode.ConfigurationTarget.Global);
    services.dispose();
    rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });

  const shown = (): string[] => view.getChildren().map((item) => {
    const { label, description } = view.getTreeItem(item);
    return `${typeof label === 'string' ? label : ''} ${String(description)}`;
  });

  async function edit(index: number, value: string | undefined): Promise<void> {
    await withWindow({ showInputBox: answerWith(value).dialog }, async () => {
      await commands.get('luck.editParameter')?.(view.getChildren()[index]);
    });
    await view.refresh();
  }

  it('tells the missing values and the defaults before a run', async () => {
    assert.deepEqual(shown(), ['{a} value missing', '{b=1} 1 (default)']);
    assert.equal(tree.message, 'report.sql');
    assert.equal(luck.runs.length, 0);
    await edit(0, 'bad');
    assert.deepEqual(shown(), ['{a} bad (not valid: does not fit)', '{b=1} 1 (default)']);
  });

  it('starts nothing while it is hidden', async () => {
    const before = luck.lists;
    tree.visible = false;
    await view.refresh();
    assert.equal(luck.lists, before);
  });

  it('uses the written values in a run, and leaves no copy of them', async () => {
    await edit(0, undefined);
    assert.equal(services.edits.get(sqlFile).size, 0);
    await edit(0, "O'Brien\n😀");
    assert.deepEqual(shown(), ["{a} O'Brien 😀 (not saved)", '{b=1} 1 (default)']);
    let used = '';
    luck.onRun = (args, end) => {
      used = readFileSync(valueOf(args, '--params-file'), 'utf8');
      writeFileSync(valueOf(args, '--summary'), summaryText(0, [statement()]));
      end(0);
    };
    await vscode.window.showTextDocument(vscode.Uri.file(sqlFile));
    assert.equal((await new FileRunner(services, storage).runActiveFile())?.kind, 'completed');
    assert.deepEqual(JSON.parse(used), { '{a}': "O'Brien\n😀" });
    const files = readdirSync(storage, { recursive: true, encoding: 'utf8' });
    assert.deepEqual(files.filter((file) => file.endsWith('.sqlp')), []);
    assert.equal(files.filter((file) => file.endsWith('summary.json')).length, 1);
  });

  /** LUCK refuses the run while the parameter has no valid value. */
  function refuseWithoutValue(): void {
    luck.onRun = (args, end) => {
      const file = args.includes('--params-file') ? valueOf(args, '--params-file') : undefined;
      const values = file === undefined ? {} : (JSON.parse(readFileSync(file, 'utf8')) as Record<string, string>);
      if ((values['{a}'] ?? '') === '' || values['{a}'] === 'bad') {
        end(2);
        return;
      }
      writeFileSync(valueOf(args, '--summary'), summaryText(0, [statement()]));
      end(0);
    };
  }

  it('asks for a missing value when a run needs it, and runs the file', async () => {
    refuseWithoutValue();
    const input = answerWith('x');
    const errors = answerWith(undefined);
    await withWindow({ showInputBox: input.dialog, showErrorMessage: errors.dialog }, async () => {
      assert.equal((await new FileRunner(services, storage).runActiveFile())?.kind, 'completed');
    });
    // Only the one without a value: the other has a default.
    assert.deepEqual(input.calls.map(([options]) => (options as vscode.InputBoxOptions).title), ['Value of {a}']);
    assert.equal(luck.runs.length, 2);
    assert.equal(errors.calls.length, 0);
    assert.equal(services.edits.get(sqlFile).get('{a}'), 'x');
  });

  it('tells why nothing ran when the value is not given or is not valid', async () => {
    refuseWithoutValue();
    for (const [answer, runs] of [[undefined, 1], ['bad', 2]] as const) {
      luck.runs.length = 0;
      const errors = answerWith(undefined);
      await withWindow({ showInputBox: answerWith(answer).dialog, showErrorMessage: errors.dialog }, async () => {
        assert.equal((await new FileRunner(services, storage).runActiveFile())?.kind, 'refused');
      });
      assert.equal(luck.runs.length, runs);
      assert.equal(errors.calls.length, 1);
      assert.match(String(errors.calls[0]?.[0]), /executed nothing/);
    }
  });

  it('replaces the values of the chosen file, and an empty one uses the default', async () => {
    const file = path.join(folder, 'values.sqlp');
    writeFileSync(file, toParameterText(new Map([['{a}', 'from file'], ['{b=1}', '2']])));
    await services.parameters.set(sqlFile, file);
    await view.refresh();
    assert.deepEqual(shown(), ['{a} from file', '{b=1} 2']);
    assert.equal(tree.message, 'report.sql, with the values of values.sqlp');
    await edit(1, '');
    assert.deepEqual(shown(), ['{a} from file', '{b=1} 1 (default)']);
    assert.match(readFileSync(file, 'utf8'), /"2"/);
    await commands.get('luck.discardParameters')?.();
    await view.refresh();
    assert.deepEqual(shown(), ['{a} from file', '{b=1} 2']);
  });

  it('saves the values only where the user chooses, and then uses that file', async () => {
    await edit(0, 'x');
    const target = vscode.Uri.file(path.join(folder, 'saved.sqlp'));
    await withWindow({ showSaveDialog: answerWith(undefined).dialog }, async () => {
      await commands.get('luck.saveParameters')?.();
    });
    assert.equal(existsSync(target.fsPath), false);
    await withWindow({ showSaveDialog: answerWith(target).dialog }, async () => {
      await commands.get('luck.saveParameters')?.();
    });
    assert.deepEqual(JSON.parse(readFileSync(target.fsPath, 'utf8')), { '{a}': 'x' });
    assert.equal(services.parameters.get(sqlFile), target.fsPath);
    assert.equal(services.edits.get(sqlFile).size, 0);
  });

  it('explains why there is nothing to show', async () => {
    luck.parameters = [];
    await view.refresh();
    assert.deepEqual([shown(), tree.message], [[], 'report.sql has no parameters.']);
  });

  it('escapes the characters that a YAML reader would change', () => {
    const text = toParameterText(new Map([['{a}', '\u007f\u0085é😀']]));
    assert.ok(text.includes('\\u007f\\u0085é😀'));
    assert.deepEqual(JSON.parse(text), { '{a}': '\u007f\u0085é😀' });
  });
});
