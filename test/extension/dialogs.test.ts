import * as assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { selectDataSource } from '../../src/commands/dataSourceCommands';
import { requireExecutable, selectExecutable } from '../../src/commands/executableCommands';
import { selectParameterFile } from '../../src/commands/parameterCommands';
import { FileRunner } from '../../src/commands/runCommands';
import { readExecutablePath, saveExecutablePath } from '../../src/configuration/extensionSettings';
import { SimulatedLuck } from './simulatedLuck';
import { createTestServices, type TestServices } from './testServices';
import { answerWith, withWindow } from './windowAnswers';

/** The answers replace the dialogs of VS Code, whose own behavior is not tested here. */
describe('dialogs', () => {
  let folder: string;
  let sqlFile: string;
  let executable: string;
  let luck: SimulatedLuck;
  let services: TestServices;
  let runner: FileRunner;

  beforeEach(async () => {
    folder = mkdtempSync(path.join(tmpdir(), 'luck dialogs ñ-'));
    sqlFile = path.join(folder, 'report.sql');
    writeFileSync(sqlFile, 'select 1;\n');
    // The path that VS Code gives back, which on Windows has the drive in lower case.
    executable = vscode.Uri.file(path.join(folder, process.platform === 'win32' ? 'Luck-cli.exe' : 'Luck')).fsPath;
    writeFileSync(executable, '');
    await saveExecutablePath(executable);
    luck = new SimulatedLuck();
    services = createTestServices(luck);
    await services.dataSource.set('LUCK_DEMO');
    runner = new FileRunner(services, path.join(folder, 'storage'));
  });

  afterEach(async () => {
    runner.dispose();
    await vscode.commands.executeCommand('workbench.action.revertAndCloseActiveEditor');
    await vscode.workspace.getConfiguration('luck').update('executablePath', undefined, vscode.ConfigurationTarget.Global);
    services.dispose();
    rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });

  async function openFile(): Promise<vscode.TextEditor> {
    return vscode.window.showTextDocument(vscode.Uri.file(sqlFile));
  }

  it('saves the changes of the parameter file only when the question is accepted', async () => {
    const { document } = await openFile();
    const parameterFile = path.join(folder, 'report.sqlp');
    writeFileSync(parameterFile, '{}\n');
    await services.parameters.set(document.uri.fsPath, parameterFile);
    const editor = await vscode.window.showTextDocument(vscode.Uri.file(parameterFile), { preview: false });
    await editor.edit((edit) => {
      edit.insert(new vscode.Position(0, 0), '# changed\n');
    });
    const rejected = answerWith(undefined);
    await withWindow({ showWarningMessage: rejected.dialog }, async () => {
      assert.equal(await runner.runActiveFile(document.uri), undefined);
    });
    assert.deepEqual(rejected.calls[0]?.[1], { modal: true });
    assert.equal(luck.runs.length, 0);
    assert.equal(editor.document.isDirty, true);

    await withWindow({ showWarningMessage: answerWith('Save and Run').dialog }, async () => {
      assert.equal((await runner.runActiveFile(document.uri))?.kind, 'completed');
    });
    assert.match(readFileSync(parameterFile, 'utf8'), /^# changed/);
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
  });

  it('stops the program with the cancel button of the progress', async () => {
    await openFile();
    const source = new vscode.CancellationTokenSource();
    luck.onRun = () => {
      // After the start: the runner has to know the program before it can stop it.
      setTimeout(() => {
        source.cancel();
      }, 10);
    };
    const options: vscode.ProgressOptions[] = [];
    const withProgress = (given: vscode.ProgressOptions, task: Parameters<typeof vscode.window.withProgress>[1]): Thenable<unknown> => {
      options.push(given);
      return task({ report: () => undefined }, source.token);
    };
    try {
      await withWindow({ withProgress }, async () => {
        assert.equal((await runner.runActiveFile())?.kind, 'unknown');
      });
    } finally {
      source.dispose();
    }
    assert.equal(options.at(-1)?.cancellable, true);
    assert.deepEqual(luck.calls, ['interrupt']);
  });

  it('saves the program only when one is chosen and it is valid', async () => {
    await saveExecutablePath('');
    const other = path.join(folder, 'other.exe');
    writeFileSync(other, '');
    await withWindow({ showOpenDialog: answerWith(undefined).dialog }, async () => {
      assert.equal(await selectExecutable(services), undefined);
    });
    const errors = answerWith(undefined);
    await withWindow(
      { showOpenDialog: answerWith([vscode.Uri.file(other)]).dialog, showErrorMessage: errors.dialog },
      async () => {
        assert.equal(await selectExecutable(services), undefined);
      }
    );
    assert.equal(errors.calls.length, 1);
    assert.equal(readExecutablePath(), '');

    // The button of the message opens the same dialog.
    await withWindow(
      {
        showErrorMessage: answerWith('Select Program').dialog,
        showOpenDialog: answerWith([vscode.Uri.file(executable)]).dialog
      },
      async () => {
        assert.deepEqual(await requireExecutable(services), {
          executable, version: '1.4.0', canLimit: true, canStop: true, canListParameters: true, canChooseStatements: true, canProtectFormulas: true,
          canOpenFiles: true, canListSnippets: true, canOpenText: true
        });
      }
    );
    assert.equal(readExecutablePath(), executable);
  });

  it('names the version of LUCK, and refuses the one of another contract', async () => {
    await saveExecutablePath('');
    const choose = { showOpenDialog: answerWith([vscode.Uri.file(executable)]).dialog };
    luck.version = '{"schemaVersion": 1, "luck": "3.0.0", "contract": "2.0.0"}';
    const errors = answerWith(undefined);
    await withWindow({ ...choose, showErrorMessage: errors.dialog }, async () => {
      assert.equal(await selectExecutable(services), undefined);
    });
    assert.match(String(errors.calls[0]?.[0]), /^LUCK 3\.0\.0 does not work/);
    assert.equal(readExecutablePath(), '');

    luck.version = '{"schemaVersion": 1, "luck": "1.4.0", "contract": "1.9.2"}';
    const messages = answerWith(undefined);
    await withWindow({ ...choose, showInformationMessage: messages.dialog }, async () => {
      assert.equal((await selectExecutable(services))?.version, '1.4.0');
    });
    assert.deepEqual(messages.calls, [['LUCK 1.4.0 is ready to use.']]);
  });

  it('offers the programs that it finds, and uses one only when it is chosen', async () => {
    await saveExecutablePath('');
    // Not "Luck", which on Linux is the program of the other tests.
    mkdirSync(path.join(folder, 'Luck-app'));
    const found = path.join(folder, 'Luck-app', path.basename(executable));
    writeFileSync(found, '');
    const searching = { ...services, searchFolders: () => [folder] };
    const rejected = answerWith(undefined);
    await withWindow({ showQuickPick: rejected.dialog }, async () => {
      assert.equal(await selectExecutable(searching), undefined);
    });
    assert.deepEqual((rejected.calls[0]?.[0] as vscode.QuickPickItem[]).map(({ detail }) => detail), [found, undefined]);
    assert.equal(readExecutablePath(), '');

    const last = answerWith((items: vscode.QuickPickItem[]) => items.at(-1));
    await withWindow({ showQuickPick: last.dialog, showOpenDialog: answerWith([vscode.Uri.file(executable)]).dialog }, async () => {
      assert.equal((await selectExecutable(searching))?.executable, executable);
    });
    await withWindow({ showQuickPick: answerWith((items: vscode.QuickPickItem[]) => items[0]).dialog }, async () => {
      assert.equal((await selectExecutable(searching))?.executable, found);
    });
    assert.equal(readExecutablePath(), found);
  });

  it('changes the data source only when one is chosen or written', async () => {
    const choose = (label: string) => (items: vscode.QuickPickItem[]) => items.find((item) => item.label === label);
    await withWindow({ showQuickPick: answerWith(undefined).dialog }, async () => {
      assert.equal(await selectDataSource(services), undefined);
    });
    assert.equal(services.dataSource.get(), 'LUCK_DEMO');
    await withWindow({ showQuickPick: answerWith(choose('LUCK_OTHER')).dialog }, async () => {
      assert.equal(await selectDataSource(services), 'LUCK_OTHER');
    });

    const list = answerWith(choose('Enter a name...'));
    await withWindow({ showQuickPick: list.dialog, showInputBox: answerWith(undefined).dialog }, async () => {
      assert.equal(await selectDataSource(services), undefined);
    });
    assert.equal(services.dataSource.get(), 'LUCK_OTHER');
    const input = answerWith('Ventas Bogotá');
    await withWindow({ showQuickPick: list.dialog, showInputBox: input.dialog }, async () => {
      assert.equal(await selectDataSource(services), 'Ventas Bogotá');
    });
    const options = input.calls[0]?.[0] as vscode.InputBoxOptions;
    assert.equal(await options.validateInput?.('Ventas'), undefined);
    assert.equal(typeof (await options.validateInput?.('A;PWD=x')), 'string');
  });

  it('uses a parameter file of another folder only when one is chosen', async () => {
    const { document } = await openFile();
    mkdirSync(path.join(folder, 'other'));
    const parameterFile = vscode.Uri.file(path.join(folder, 'other', 'values.sqlp'));
    writeFileSync(parameterFile.fsPath, '');
    await withWindow({ showOpenDialog: answerWith(undefined).dialog }, () => selectParameterFile(services));
    assert.equal(services.parameters.get(document.uri.fsPath), undefined);
    await withWindow({ showOpenDialog: answerWith([parameterFile]).dialog }, () => selectParameterFile(services));
    assert.equal(services.parameters.get(document.uri.fsPath), parameterFile.fsPath);
  });
});
