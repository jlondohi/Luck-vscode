import * as assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { selectParameterFile } from '../../src/commands/parameterCommands';
import { toDetail } from '../../src/commands/notificationText';
import { FileRunner, type SaveQuestion } from '../../src/commands/runCommands';
import { statement, summaryText } from '../fixtures';
import { fileHash, listed, SimulatedLuck, valueOf } from './simulatedLuck';
import { createTestServices, type TestServices } from './testServices';
import { answerWith, withWindow } from './windowAnswers';

describe('run of the active file', () => {
  const settings = () => vscode.workspace.getConfiguration('luck');
  let folder: string;
  let sqlFile: string;
  let luck: SimulatedLuck;
  let services: TestServices;

  beforeEach(async () => {
    folder = mkdtempSync(path.join(tmpdir(), 'luck run ñ-'));
    sqlFile = path.join(folder, 'my report.SQL');
    writeFileSync(sqlFile, 'select 1;\n');
    const executable = path.join(folder, process.platform === 'win32' ? 'Luck-cli.exe' : 'Luck');
    writeFileSync(executable, '');
    // The profile of the tests is temporary: these are not the settings of the developer.
    await settings().update('executablePath', executable, vscode.ConfigurationTarget.Global);
    luck = new SimulatedLuck();
    services = createTestServices(luck);
    await services.dataSource.set('LUCK_DEMO');
  });

  afterEach(async () => {
    await vscode.commands.executeCommand('workbench.action.revertAndCloseActiveEditor');
    await settings().update('executablePath', undefined, vscode.ConfigurationTarget.Global);
    services.dispose();
    // Not the synchronous one: while it waits, VS Code cannot release the folder.
    await rm(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });

  async function openFile(): Promise<vscode.TextEditor> {
    return vscode.window.showTextDocument(await vscode.workspace.openTextDocument(vscode.Uri.file(sqlFile)));
  }

  const neverAsk: SaveQuestion = () => Promise.reject(new Error('A saved file needs no question'));

  function createRunner(confirmSave: SaveQuestion = neverAsk): FileRunner {
    return new FileRunner(services, path.join(folder, 'storage'), undefined, confirmSave);
  }

  async function waitForRun(): Promise<void> {
    while (luck.runs.length === 0) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
  }

  it('runs a saved file, each time with its own files', async () => {
    const { document } = await openFile();
    const runner = createRunner();
    assert.equal((await runner.runActiveFile())?.kind, 'completed');
    assert.equal((await runner.runActiveFile())?.kind, 'completed');
    const [first, second] = luck.runs;
    assert.ok(first && second);
    assert.equal(valueOf(first.args, '--path'), document.uri.fsPath);
    assert.ok(first.args.includes('--dsn=LUCK_DEMO'));
    for (const option of ['--summary', '--output']) {
      assert.notEqual(valueOf(first.args, option), valueOf(second.args, option));
      assert.ok(valueOf(first.args, option).startsWith(path.join(folder, 'storage')));
    }
  });

  it('runs the text of the screen without saving the file, and leaves no copy of it', async () => {
    const editor = await openFile();
    await editor.edit((edit) => {
      edit.insert(new vscode.Position(0, 0), '-- niño 😀\n');
    });
    const text = editor.document.getText();
    const read: string[] = [];
    luck.onStart = ([option, ...args]) => {
      if (option === '--list-statements') {
        read.push(readFileSync(args[0] ?? '', 'utf8'));
      } else if (option === '--silent') {
        read.push(readFileSync(valueOf(args, '--path'), 'utf8'));
      }
    };
    finishWith(1, [{ status: 'failed', line: 2, error: 'x' }]);
    // The runner of the tests fails if anything asks to save.
    assert.equal((await createRunner().runActiveFile())?.kind, 'statement-failed');
    assert.deepEqual(read, [text, text]);
    assert.equal(path.basename(valueOf(luck.runs[0]?.args ?? [], '--path')), 'my report.SQL');
    assert.equal(editor.document.isDirty, true);
    assert.equal(readFileSync(sqlFile, 'utf8'), 'select 1;\n');
    assert.deepEqual(leftFiles(), []);
    // The mark is in the line of the text that ran.
    assert.deepEqual(marks().map(({ range }) => range.start.line), [1]);
  });

  it('runs the file of the button, also when another editor or the log is the active one', async () => {
    const { document } = await openFile();
    const other = path.join(folder, 'other.sql');
    writeFileSync(other, 'select 2;\n');
    await vscode.window.showTextDocument(vscode.Uri.file(other), { viewColumn: vscode.ViewColumn.Beside, preview: false });
    const runner = createRunner();
    await runner.runActiveFile(document.uri);
    await runner.runActiveFile();
    await vscode.window.showTextDocument(await vscode.workspace.openTextDocument({ content: 'log' }));
    await runner.runActiveFile(document.uri);
    // A file that is not open has no button.
    assert.equal(await runner.runActiveFile(vscode.Uri.file(path.join(folder, 'closed.sql'))), undefined);
    assert.deepEqual(luck.runs.map(({ args }) => path.basename(valueOf(args, '--path'))), ['my report.SQL', 'other.sql', 'my report.SQL']);
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
  });

  it('refuses a document that is not a .sql file on the disk', async () => {
    await vscode.window.showTextDocument(await vscode.workspace.openTextDocument({ language: 'sql', content: 'select 1' }));
    assert.equal(await createRunner().runActiveFile(), undefined);
    assert.equal(luck.runs.length, 0);
  });

  it('runs one file at a time and does not confirm a cancelled run', async () => {
    luck.onRun = () => undefined;
    await openFile();
    const runner = createRunner();
    const running = runner.runActiveFile();
    await waitForRun();
    assert.equal(await runner.runActiveFile(), undefined);
    runner.cancel();
    runner.cancel();
    assert.equal((await running)?.kind, 'unknown');
    assert.equal(luck.runs.length, 1);
    assert.deepEqual(luck.calls, ['interrupt']);
  });

  it('runs only the statement of the cursor', async () => {
    writeFileSync(sqlFile, 'select 1;\nselect 2;\n\n');
    luck.statements = [listed(1, 1), listed(2, 2)];
    const editor = await openFile();
    const runner = createRunner();
    editor.selection = new vscode.Selection(1, 3, 1, 3);
    assert.equal((await runner.runStatement())?.kind, 'completed');
    editor.selection = new vscode.Selection(2, 0, 2, 0);
    const messages = answerWith(undefined);
    await withWindow({ showInformationMessage: messages.dialog }, async () => {
      assert.equal(await runner.runStatement(), undefined);
    });
    assert.match(String(messages.calls.at(-1)?.[0]), /no statement/);
    await runner.runActiveFile();
    const [one, whole, ...others] = luck.runs;
    assert.ok(one && whole);
    assert.equal(others.length, 0);
    assert.deepEqual([valueOf(one.args, '--statements'), valueOf(one.args, '--expect-sha256')], ['2', fileHash]);
    assert.equal(whole.args.includes('--statements'), false);
    assert.equal(valueOf(whole.args, '--expect-sha256'), fileHash);
  });

  it('asks what the window of LUCK would ask, and by default runs nothing', async () => {
    luck.statements = [
      listed(1, 1), listed(2, 2, { findings: ['dml-without-where', 'later-rule'], changesData: true }), listed(3, 3, { changesData: true })
    ];
    const editor = await openFile();
    const runner = createRunner();
    const ask = async (answer: string | undefined, run: () => Promise<unknown>) => {
      luck.runs.length = 0;
      const warnings = answerWith(answer);
      await withWindow({ showWarningMessage: warnings.dialog }, async () => {
        await run();
      });
      const [message, options, first] = (warnings.calls[0] ?? []) as [string?, vscode.MessageOptions?, string?];
      return { asked: warnings.calls.length, runs: luck.runs.length, message, detail: options?.detail ?? '', modal: options?.modal, first };
    };
    const file = () => runner.runActiveFile();
    const refused = await ask(undefined, file);
    assert.deepEqual([refused.asked, refused.runs, refused.modal, refused.first], [1, 0, true, 'Do Not Run']);
    assert.match(refused.detail, /^Line 2: UPDATE or DELETE without WHERE.*\nLine 2: The review of LUCK found a possible mistake\.$/);
    assert.equal((await ask('Do Not Run', file)).runs, 0);
    assert.equal((await ask('Run Anyway', file)).runs, 1);

    // Only what runs is asked.
    editor.selection = new vscode.Selection(0, 0, 0, 0);
    const statementOne = await ask(undefined, () => runner.runStatement());
    assert.deepEqual([statementOne.asked, statementOne.runs], [0, 1]);

    editor.selection = new vscode.Selection(1, 0, 1, 0);
    assert.match((await ask(undefined, () => runner.runStatement())).message ?? '', /statement 2 \(line 2\) of my report\.SQL/);

    // The user turned the review off, but an organization asks for the changes of this data source.
    luck.review = { askFindings: false, confirmChanges: true, dataSourceName: 'Sales - live' };
    const changes = await ask(undefined, file);
    assert.deepEqual([changes.asked, changes.runs], [1, 0]);
    assert.match(changes.message ?? '', /Sales - live/);
    assert.match(changes.detail, /^Your organization.*\n\nLine 2: it may change data\.\nLine 3: it may change data\.$/);
    luck.review = { askFindings: false, confirmChanges: false, dataSourceName: null };
    assert.deepEqual((({ asked, runs }) => [asked, runs])(await ask(undefined, file)), [0, 1]);
  });

  it('reviews a file once while it does not change, and again when it does', async () => {
    let lists = 0;
    luck.onStart = ([option]) => {
      lists += option === '--list-statements' ? 1 : 0;
    };
    // The hash is the one of the file, as LUCK gives it.
    const useHash = (): void => {
      luck.hash = createHash('sha256').update(readFileSync(sqlFile)).digest('hex');
    };
    useHash();
    const { document } = await openFile();
    const runner = createRunner();
    await runner.reviews.warm(document);
    assert.deepEqual([lists, luck.runs.length], [1, 0]);
    await runner.runActiveFile();
    await runner.runActiveFile();
    assert.equal(lists, 1);
    assert.equal(valueOf(luck.runs[1]?.args ?? [], '--expect-sha256'), luck.hash);

    writeFileSync(sqlFile, 'select 2;\n');
    useHash();
    await runner.runActiveFile();
    assert.equal(lists, 2);
    // Another data source can need a confirmation that the first one did not.
    await services.dataSource.set('LUCK_OTHER');
    await runner.runActiveFile();
    assert.equal(lists, 3);
    // An answer about another content is never kept.
    luck.hash = fileHash;
    await services.dataSource.set('LUCK_THIRD');
    await runner.runActiveFile();
    await runner.runActiveFile();
    assert.equal(lists, 5);
  });

  it('asks before a run that LUCK could not review', async () => {
    luck.statements = [listed(0, 1)];
    await openFile();
    const runner = createRunner();
    const warnings = answerWith(undefined);
    await withWindow({ showWarningMessage: warnings.dialog, showErrorMessage: answerWith(undefined).dialog }, async () => {
      assert.equal(await runner.runActiveFile(), undefined);
      assert.equal(await runner.runStatement(), undefined);
    });
    assert.equal(luck.runs.length, 0);
    assert.equal(warnings.calls.length, 1);
    await withWindow({ showWarningMessage: answerWith('Run Anyway').dialog }, async () => {
      assert.equal((await runner.runActiveFile())?.kind, 'completed');
    });
    assert.equal(luck.runs[0]?.args.includes('--expect-sha256'), false);
  });

  it('limits the rows with the setting of the user, and tells a partial result', async () => {
    await openFile();
    finishWith(0, [{ output: 'rows-01.csv', rows: 3, truncated: true }, { number: 2, output: 'rows-02.csv', rows: 1 }]);
    const messages = answerWith(undefined);
    const runner = createRunner();
    try {
      await withWindow({ showInformationMessage: messages.dialog }, async () => {
        for (const value of [undefined, 3, 0, 100_001]) {
          await settings().update('maxRows', value, vscode.ConfigurationTarget.Global);
          await runner.runActiveFile();
        }
      });
    } finally {
      await settings().update('maxRows', undefined, vscode.ConfigurationTarget.Global);
    }
    const limits = luck.runs.map(({ args }) => (args.includes('--limit') ? valueOf(args, '--limit') : undefined));
    assert.deepEqual(limits, ['10000', '3', '10000', '10000']);
    assert.match(String(messages.calls[0]?.[0]), /Partial results.*: 1\./);
    assert.deepEqual(services.results.shown?.map(({ isPartial }) => isPartial), [true, false]);
  });

  it('runs without a limit on an older program, and says it once', async () => {
    luck.help = luck.help.replace(/--limit .*(?=--list-dsn)/, '');
    await openFile();
    const warnings = answerWith(undefined);
    const runner = createRunner();
    await withWindow({ showWarningMessage: warnings.dialog }, async () => {
      assert.equal((await runner.runActiveFile())?.kind, 'completed');
      assert.equal((await runner.runActiveFile())?.kind, 'completed');
    });
    assert.ok(luck.runs.every(({ args }) => !args.includes('--limit') && !args.includes('--stop-on-stdin')));
    assert.ok(luck.runs.every(({ stopOnInput }) => stopOnInput !== true));
    assert.equal(warnings.calls.length, 1);
    assert.match(String(warnings.calls[0]?.[0]), /reads every row/);
    await withWindow({ showWarningMessage: warnings.dialog }, async () => {
      assert.equal(await runner.runStatement(), undefined);
    });
    assert.match(String(warnings.calls[1]?.[0]), /cannot run only one statement/);
    assert.equal(luck.runs.length, 2);
  });

  it('offers the forced end again when the run is asked while it does not stop', async () => {
    luck.onRun = () => undefined;
    luck.ignoresInterrupt = true;
    await openFile();
    const runner = createRunner();
    const running = runner.runActiveFile();
    await waitForRun();
    runner.cancel();
    const warnings = answerWith('Force End');
    await withWindow({ showWarningMessage: warnings.dialog }, async () => {
      assert.equal(await runner.runActiveFile(), undefined);
      assert.equal((await running)?.kind, 'unknown');
    });
    assert.match(String(warnings.calls[0]?.[0]), /still waiting/);
    assert.deepEqual(luck.calls, ['interrupt', 'terminate']);
    assert.equal(luck.runs.length, 1);
  });

  it('does not let the name of a file add links to a message', async () => {
    sqlFile = path.join(folder, '[a](b).sql');
    writeFileSync(sqlFile, 'select 1;\n');
    await openFile();
    const messages = answerWith(undefined);
    await withWindow({ showInformationMessage: messages.dialog }, async () => {
      assert.equal((await createRunner().runActiveFile())?.kind, 'completed');
    });
    assert.equal(messages.calls.length, 1);
    assert.match(String(messages.calls[0]?.[0]), /\[a\] \(b\)\.sql/);
  });

  it('tells a confirmed cancellation, with what was executed', async () => {
    let finish = (): void => undefined;
    luck.onRun = (args, end) => {
      finish = () => {
        const statements = [statement(), statement({ number: 2, status: 'stopped' }), statement({ number: 3, status: 'not-run' })];
        writeFileSync(valueOf(args, '--summary'), summaryText(130, statements));
        end(130);
      };
    };
    luck.ignoresInterrupt = true;
    await openFile();
    const runner = createRunner();
    const warnings = answerWith(undefined);
    await withWindow({ showWarningMessage: warnings.dialog }, async () => {
      const running = runner.runActiveFile();
      await waitForRun();
      runner.cancel();
      finish();
      assert.equal((await running)?.kind, 'cancelled');
    });
    assert.ok(luck.runs[0]?.stopOnInput === true && luck.runs[0].args.includes('--stop-on-stdin'));
    assert.match(String(warnings.calls[0]?.[0]), /was cancelled.*: 1\. .*may have changed data/);
  });

  it('ends the program when the extension stops', async () => {
    luck.onRun = () => undefined;
    await openFile();
    const runner = createRunner();
    const running = runner.runActiveFile();
    await waitForRun();
    runner.dispose();
    await running;
    assert.deepEqual(luck.calls, ['terminate']);
  });

  it('reports the statement that failed', async () => {
    luck.onRun = (args, end) => {
      writeFileSync(valueOf(args, '--summary'), summaryText(1, [statement({ status: 'failed', error: 'no such table' })]));
      end(1);
    };
    await openFile();
    assert.equal((await createRunner().runActiveFile())?.kind, 'statement-failed');
  });

  /** Ends a run with the given exit code, after saving a file for each statement that names one. */
  function finishWith(code: number, statements: Parameters<typeof statement>[0][]): void {
    luck.onRun = (args, end) => {
      const output = valueOf(args, '--output');
      mkdirSync(output);
      const saved = statements.map((values) => {
        if (typeof values?.output !== 'string') {
          return statement(values);
        }
        const file = path.resolve(output, values.output);
        writeFileSync(file, 'id\n1\n');
        return statement({ ...values, output: file });
      });
      writeFileSync(valueOf(args, '--summary'), summaryText(code, saved));
      end(code);
    };
  }

  function marks(): vscode.Diagnostic[] {
    return vscode.languages.getDiagnostics(vscode.Uri.file(sqlFile)).filter(({ source }) => source === 'LUCK');
  }

  it('marks the statement that failed until the text changes', async () => {
    writeFileSync(sqlFile, 'select 1;\n  select x;\n');
    finishWith(1, [{ line: 1 }, { number: 2, line: 2, status: 'failed', error: 'no such column: x' }]);
    const editor = await openFile();
    const runner = createRunner(() => Promise.resolve(true));
    await runner.runActiveFile();
    const [mark, ...others] = marks();
    assert.ok(mark);
    assert.equal(others.length, 0);
    assert.equal(mark.message, 'no such column: x');
    assert.deepEqual([mark.range.start.line, mark.range.start.character], [1, 2]);

    await editor.edit((edit) => {
      edit.insert(new vscode.Position(0, 0), '-- changed\n');
    });
    assert.deepEqual(marks(), []);

    await runner.runActiveFile();
    assert.equal(marks().length, 1);
    finishWith(0, [{}]);
    await runner.runActiveFile();
    assert.deepEqual(marks(), []);
  });

  it('does not mark a text that changed during the run, or a line that does not exist', async () => {
    const editor = await openFile();
    finishWith(4, [{ line: 99, status: 'assertion-failed' }]);
    assert.equal((await createRunner().runActiveFile())?.kind, 'assertion-failed');
    assert.deepEqual(marks(), []);

    let finish = (): void => undefined;
    luck.runs.length = 0;
    luck.onRun = (args, end) => {
      finish = () => {
        writeFileSync(valueOf(args, '--summary'), summaryText(1, [statement({ status: 'failed' })]));
        end(1);
      };
    };
    const running = createRunner().runActiveFile();
    await waitForRun();
    await editor.edit((edit) => {
      edit.insert(new vscode.Position(0, 0), '-- changed\n');
    });
    finish();
    assert.equal((await running)?.kind, 'statement-failed');
    assert.deepEqual(marks(), []);
  });

  /** Every file that is left in the private storage. */
  function leftFiles(): string[] {
    const storage = path.join(folder, 'storage');
    return readdirSync(storage, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).map(({ name }) => name);
  }

  it('keeps the rows in memory and leaves no file, however the run ends', async () => {
    await openFile();
    finishWith(0, [{ output: 'rows-01.csv', rows: 1 }, { number: 2, output: '../outside.csv' }]);
    const runner = createRunner();
    await runner.runActiveFile();
    // The second file is outside the folder of the run: it is never read.
    assert.deepEqual(services.results.shown?.map(({ table }) => table?.rows), [[['1']], undefined]);
    assert.deepEqual(leftFiles(), []);

    finishWith(1, [{ output: 'rows-01.csv', rows: 1 }, { number: 2, status: 'failed', error: 'x' }]);
    assert.equal((await runner.runActiveFile())?.kind, 'statement-failed');
    assert.equal(services.results.shown.length, 1);
    assert.deepEqual(leftFiles(), []);

    // Forced to end while it was writing.
    luck.onRun = (args, end) => {
      mkdirSync(valueOf(args, '--output'));
      writeFileSync(path.join(valueOf(args, '--output'), 'rows-01.csv'), 'id\n1');
      end(null);
    };
    assert.equal((await runner.runActiveFile())?.kind, 'unknown');
    assert.deepEqual(services.results.shown, []);
    assert.deepEqual(leftFiles(), []);
  });

  it('saves every row where the user can find it, without showing them', async () => {
    const editor = await openFile();
    editor.selection = new vscode.Selection(0, 0, 0, 0);
    const downloads = path.join(folder, 'Downloads');
    mkdirSync(downloads);
    const opened: string[] = [];
    services = {
      ...services,
      downloadsFolder: () => downloads,
      openWithSystem: (file) => Promise.resolve(opened.push(file) > 0)
    };
    finishWith(0, [{ output: 'rows-01.csv', rows: 1 }]);
    const messages = answerWith(undefined);
    await withWindow({ showInformationMessage: messages.dialog }, async () => {
      assert.equal((await createRunner().saveStatement(undefined, false))?.kind, 'completed');
    });
    const [run] = luck.runs;
    assert.ok(run);
    assert.equal(run.args.includes('--limit'), false);
    assert.ok(run.args.includes('--protect-formulas'));
    assert.equal(valueOf(run.args, '--statements'), '1');
    const [name = '', ...others] = readdirSync(downloads);
    assert.match(name, /^\d{8}-\d{6}\.csv$/);
    assert.deepEqual(others, []);
    assert.equal(readFileSync(path.join(downloads, name), 'utf8'), 'id\n1\n');
    assert.deepEqual(opened, [path.join(downloads, name)]);
    assert.equal(services.results.shown, undefined);
    const [text, ...buttons] = messages.calls[0] ?? [];
    assert.match(String(text), /^Saved 1 rows in .*\d{8}-\d{6}\.csv$/);
    assert.deepEqual(buttons, ['Open', 'Show in Folder']);
    assert.deepEqual(leftFiles(), []);
  });

  it('opens no file when LUCK cannot protect its texts, or when the user chose the place', async () => {
    const editor = await openFile();
    editor.selection = new vscode.Selection(0, 0, 0, 0);
    const downloads = path.join(folder, 'Downloads');
    mkdirSync(downloads);
    const opened: string[] = [];
    services = { ...services, downloadsFolder: () => downloads, openWithSystem: (file) => Promise.resolve(opened.push(file) > 0) };
    finishWith(0, [{ output: 'rows-01.csv', rows: 1 }]);
    const messages = answerWith(undefined);
    const place = answerWith(vscode.Uri.file(path.join(folder, 'chosen.csv')));
    await withWindow({ showSaveDialog: place.dialog, showInformationMessage: messages.dialog }, async () => {
      assert.equal((await createRunner().saveStatement(undefined, true))?.kind, 'completed');
      luck.help = luck.help.replace(' --protect-formulas', '');
      const older = path.join(folder, 'older', path.basename(settings().get<string>('executablePath') ?? ''));
      mkdirSync(path.dirname(older));
      writeFileSync(older, '');
      await settings().update('executablePath', older, vscode.ConfigurationTarget.Global);
      assert.equal((await createRunner().saveStatement(undefined, false))?.kind, 'completed');
    });
    assert.equal(luck.runs.length, 2);
    assert.ok(luck.runs.every(({ args }) => !args.includes('--protect-formulas')));
    assert.deepEqual(opened, []);
    assert.deepEqual(messages.calls.map((call) => call.slice(1)), [['Open', 'Show in Folder'], ['Open', 'Show in Folder']]);
  });

  it('asks where to save, and runs nothing without an answer or with another format', async () => {
    const editor = await openFile();
    editor.selection = new vscode.Selection(0, 0, 0, 0);
    const runner = createRunner();
    const target = path.join(folder, 'chosen.parquet');
    for (const answer of [undefined, vscode.Uri.file(path.join(folder, 'chosen.txt'))]) {
      await withWindow({ showSaveDialog: answerWith(answer).dialog, showErrorMessage: answerWith(undefined).dialog }, async () => {
        assert.equal(await runner.saveStatement(undefined, true), undefined);
      });
    }
    assert.equal(luck.runs.length, 0);
    finishWith(0, [{ output: 'rows-01.parquet', rows: 1 }]);
    const messages = answerWith(undefined);
    // Without a folder of downloads, F5 also asks.
    const places = answerWith(vscode.Uri.file(target));
    await withWindow({ showSaveDialog: places.dialog, showInformationMessage: messages.dialog }, async () => {
      assert.equal((await runner.saveStatement(undefined, false))?.kind, 'completed');
    });
    const { defaultUri } = places.calls[0]?.[0] as vscode.SaveDialogOptions;
    assert.match(path.basename(defaultUri?.fsPath ?? ''), /^\d{8}-\d{6}\.csv$/);
    assert.equal(valueOf(luck.runs[0]?.args ?? [], '--format'), 'parquet');
    assert.ok(existsSync(target));
    assert.deepEqual(messages.calls[0]?.slice(1), ['Show in Folder']);
  });

  /** Accepts the first option of the list that a command shows. */
  async function acceptFirst(command: Promise<void>): Promise<void> {
    let done = false;
    const finished = command.finally(() => {
      done = true;
    });
    // An accepted command raises no event when the list is not open yet, so it is repeated.
    const accept = async (): Promise<void> => {
      while (!done) {
        await vscode.commands.executeCommand('workbench.action.acceptSelectedQuickOpenItem');
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    };
    await Promise.all([finished, accept()]);
  }

  it('uses a parameter file only after the user chooses it, and until it is removed', async () => {
    const parameterFile = path.join(folder, 'my report.sqlp');
    writeFileSync(parameterFile, "'{year}': '2026'\n");
    await openFile();
    const runner = createRunner();
    await runner.runActiveFile();
    await acceptFirst(selectParameterFile(services));
    await runner.runActiveFile();
    await acceptFirst(selectParameterFile(services));
    await runner.runActiveFile();
    const used = luck.runs.map(({ args }) => args.includes('--params-file'));
    assert.deepEqual(used, [false, true, false]);
    const chosen = valueOf(luck.runs[1]?.args ?? [], '--params-file');
    assert.equal(chosen.toLowerCase(), vscode.Uri.file(parameterFile).fsPath.toLowerCase());
  });

  it('does not run when the parameter file is missing or has changes that are not saved', async () => {
    const parameterFile = path.join(folder, 'other.sqlp');
    const { document } = await openFile();
    await services.parameters.set(document.uri.fsPath, parameterFile);
    assert.equal(await createRunner().runActiveFile(), undefined);

    writeFileSync(parameterFile, "'{year}': '2025'\n");
    const editor = await vscode.window.showTextDocument(vscode.Uri.file(parameterFile), { preview: false });
    await editor.edit((edit) => {
      edit.insert(new vscode.Position(0, 0), '# changed\n');
    });
    await vscode.window.showTextDocument(document);
    const asked: string[] = [];
    const runner = createRunner((name) => {
      asked.push(name);
      return Promise.resolve(false);
    });
    assert.equal(await runner.runActiveFile(), undefined);
    assert.deepEqual(asked, ['other.sqlp']);
    assert.equal(luck.runs.length, 0);
    await vscode.window.showTextDocument(editor.document);
    await vscode.commands.executeCommand('workbench.action.revertAndCloseActiveEditor');
  });

  it('can run again after a program that does not start', async () => {
    await openFile();
    const runner = createRunner();
    const { onRun } = luck;
    luck.onRun = () => {
      throw new Error('EACCES');
    };
    assert.equal(await runner.runActiveFile(), undefined);
    luck.onRun = onRun;
    assert.equal((await runner.runActiveFile())?.kind, 'completed');
  });

  it('does not let the text of a driver add links to a message', () => {
    assert.equal(toDetail('a\n[b](command:c)'), 'a [b] (command:c)');
    assert.equal(toDetail('x'.repeat(400)).length, 303);
  });
});
