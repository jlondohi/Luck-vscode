import * as assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { ProcessRunner, type CliInvocation, type CliProcess, type CliRunner, type WindowInvocation, type WindowStart } from '../../../src/cli/cliRunner';
import { GuardedRunner } from '../../../src/cli/guardedRunner';
import { requireExecutable } from '../../../src/commands/executableCommands';
import { listDataSources } from '../../../src/commands/dataSourceCommands';
import { readParameters } from '../../../src/commands/parameterValues';
import { FileRunner } from '../../../src/commands/runCommands';
import type { RunOutcome } from '../../../src/summary/runOutcome';
import { createTestServices, type TestServices } from '../testServices';
import { answerWith, withWindow } from '../windowAnswers';

const executable = process.env['LUCK_TEST_CLI'] ?? '';
const dataSource = process.env['LUCK_TEST_DSN'] ?? '';
/** A slow statement without tables, in the language of the data source. */
const slowSql = process.env['LUCK_TEST_SLOW_SQL'] ?? '';

/** Counts the programs that started, and leaves the work to the real runner. */
class CountingRunner implements CliRunner {
  starts = 0;

  constructor(private readonly inner: CliRunner) {}

  start(invocation: CliInvocation): CliProcess {
    this.starts += 1;
    return this.inner.start(invocation);
  }

  open(invocation: WindowInvocation): Promise<WindowStart> {
    return this.inner.open(invocation);
  }
}

async function wait(milliseconds: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, milliseconds));
}

/** Every statement works without tables, so nothing in the database is read or changed. */
describe('real command line of LUCK', () => {
  const settings = () => vscode.workspace.getConfiguration('luck');
  let folder: string;
  let runner: CountingRunner;
  let services: TestServices;
  let fileRunner: FileRunner;
  let storageFolder: string;

  beforeEach(async () => {
    folder = mkdtempSync(path.join(tmpdir(), 'luck real ñ-'));
    await settings().update('executablePath', executable, vscode.ConfigurationTarget.Global);
    runner = new CountingRunner(new GuardedRunner(new ProcessRunner(), () => vscode.workspace.isTrusted));
    services = createTestServices(runner);
    await services.dataSource.set(dataSource);
    storageFolder = path.join(folder, 'storage');
    fileRunner = new FileRunner(services, storageFolder, undefined, () => Promise.resolve(false));
  });

  afterEach(async () => {
    fileRunner.dispose();
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
    await settings().update('executablePath', undefined, vscode.ConfigurationTarget.Global);
    services.dispose();
    rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  });

  async function openFile(name: string, sql: string): Promise<vscode.Uri> {
    const uri = vscode.Uri.file(path.join(folder, name));
    writeFileSync(uri.fsPath, sql);
    await vscode.window.showTextDocument(uri);
    return uri;
  }

  async function run(name: string, sql: string): Promise<RunOutcome | undefined> {
    await openFile(name, sql);
    return fileRunner.runActiveFile();
  }

  it('lists the data source, with the user folder of LUCK isolated', async () => {
    const sources = await listDataSources(executable, services);
    assert.ok(sources?.some(({ name }) => name === dataSource));
    const data = process.env[process.platform === 'win32' ? 'LOCALAPPDATA' : 'XDG_DATA_HOME'] ?? '';
    assert.ok(existsSync(path.join(data, 'Luck')));
  });

  it('runs a file and opens its rows, with Unicode and spaces', async () => {
    const outcome = await run('consulta año.sql', "-- synthetic\nselect 'Bogotá, niño' as texto, 7 * 6 as calculo;\n");
    assert.equal(outcome?.kind, 'completed');
    assert.deepEqual(outcome.statements.map(({ line, rows }) => [line, rows]), [[2, 1]]);
    // Exactly the values: the separator depends on the system, and LUCK tells it.
    assert.deepEqual(services.results.shown?.map(({ table }) => table?.rows), [[['Bogotá, niño', '42']]]);
  });

  it('marks the line of the statement that failed and runs nothing after it', async () => {
    const uri = await openFile('con error.sql', 'select 1 as a;\n\n-- fails\nselect missing_column;\n\nselect 2 as b;\n');
    const outcome = await fileRunner.runActiveFile();
    assert.equal(outcome?.kind, 'statement-failed');
    assert.deepEqual(outcome.statements.map(({ status }) => status), ['executed', 'failed', 'not-run']);
    const marks = vscode.languages.getDiagnostics(uri).filter(({ source }) => source === 'LUCK');
    assert.deepEqual(marks.map(({ range }) => range.start.line), [3]);
  });

  it('needs the parameter file that the user chose', async () => {
    const uri = await openFile('parametros.sql', 'select {year} as year_value;\n');
    assert.equal((await fileRunner.runActiveFile())?.kind, 'refused');
    const program = await requireExecutable(services);
    if (program?.canListParameters === true) {
      const asked: string[] = [];
      const runnerWithView = new FileRunner(services, storageFolder, (...[, key]) => {
        asked.push(key);
        return Promise.resolve();
      });
      assert.equal((await runnerWithView.runActiveFile())?.kind, 'refused');
      assert.deepEqual(asked, ['{year}']);
      // A value for a parameter that is no longer in the text does not matter.
      services.edits.set(uri.fsPath, '{gone}', 'x');
      services.edits.set(uri.fsPath, '{year}', '2025');
      const listed = await readParameters(program, services, uri.fsPath, storageFolder, {
        text: 'select {year}, {other};'
      });
      assert.deepEqual(listed?.map(({ key, missing }) => [key, missing]), [['{year}', false], ['{other}', true]]);
      assert.equal((await runnerWithView.runActiveFile())?.kind, 'completed');
      services.edits.clear(uri.fsPath);
    }
    const parameterFile = path.join(folder, 'parametros.sqlp');
    writeFileSync(parameterFile, "'{year}': '2026'\n");
    await services.parameters.set(uri.fsPath, parameterFile);
    assert.equal((await fileRunner.runActiveFile())?.kind, 'completed');
    assert.deepEqual(services.results.shown?.map(({ table }) => table?.rows), [[['2026']]]);
  });

  it('limits the rows and tells which results are partial', async function () {
    if ((await requireExecutable(services))?.canLimit !== true) {
      this.skip();
    }
    const rows = (count: number) => [1, 2, 3, 4].slice(0, count).map((n) => `select ${n} as n`).join(' union all ');
    await settings().update('maxRows', 3, vscode.ConfigurationTarget.Global);
    try {
      const outcome = await run('limite.sql', [2, 3, 4].map((count) => `${rows(count)};\n`).join(''));
      assert.equal(outcome?.kind, 'completed');
      assert.deepEqual(outcome.statements.map((item) => [item.rows, item.truncated]), [[2, false], [3, false], [3, true]]);
    } finally {
      await settings().update('maxRows', undefined, vscode.ConfigurationTarget.Global);
    }
  });

  it('lists the parameters, runs with the written values and describes the file', async function () {
    const program = await requireExecutable(services);
    if (program?.canListParameters !== true) {
      this.skip();
    }
    const uri = await openFile('valores.sql', "select {texto:str} as texto, {n:num=5} as n; -- {no}\n");
    const storage = path.join(folder, 'storage');
    const list = async () =>
      (await readParameters(program, services, uri.fsPath, storage))?.map((item) => [item.key, item.value, item.missing]);
    assert.deepEqual(await list(), [['{texto:str}', null, true], ['{n:num=5}', '5', false]]);
    const text = "O'Brien; niño 😀";
    services.edits.set(uri.fsPath, '{texto:str}', text);
    assert.deepEqual(await list(), [['{texto:str}', text, false], ['{n:num=5}', '5', false]]);
    const outcome = await fileRunner.runActiveFile();
    assert.equal(outcome?.kind, 'completed');
    assert.deepEqual(outcome.statements[0]?.columns, [{ name: 'texto', numeric: false }, { name: 'n', numeric: true }]);
    const [shown] = services.results.shown ?? [];
    assert.ok(shown?.statement.separator);
    assert.deepEqual(shown.table?.rows, [[text, '5']]);
  });

  it('runs an assistant of LUCK on the table of the cursor, and asks for its other values', async function () {
    if ((await requireExecutable(services))?.canListSnippets !== true) {
      this.skip();
    }
    // The assistants that LUCK brings, and not the ones of the developer.
    const variable = process.platform === 'win32' ? 'LOCALAPPDATA' : 'XDG_DATA_HOME';
    const previous = process.env[variable];
    process.env[variable] = path.join(folder, 'luck data');
    mkdirSync(path.join(folder, 'luck data'));
    try {
      // In place of a table, a query without one, written without spaces.
      await openFile('asistente.sql', "select * from (select/**/'a'/**/as/**/x/**/union/**/all/**/select/**/'b')t ;\n");
      const editor = vscode.window.activeTextEditor;
      assert.ok(editor);
      editor.selection = new vscode.Selection(0, 20, 0, 20);
      const run = async (label: string, value?: string) => {
        const list = answerWith((items: vscode.QuickPickItem[]) => items.find((item) => item.label === label));
        const input = answerWith(value);
        await withWindow({ showQuickPick: list.dialog, showInputBox: input.dialog }, async () => {
          assert.equal((await fileRunner.runAssistant())?.kind, 'completed', label);
        });
        return { asked: input.calls.length, rows: services.results.shown?.map(({ title, table }) => [title.split(':')[0], table?.rows]) };
      };
      assert.deepEqual(await run('Count'), { asked: 0, rows: [['Count', [['2']]]] });
      assert.deepEqual(await run('Count by {input}', 'x'), { asked: 1, rows: [['Count by {input}', [['b', '1'], ['a', '1']]]] });
      assert.deepEqual(readdirSync(path.join(storageFolder, 'runs')), []);
    } finally {
      if (previous === undefined) {
        Reflect.deleteProperty(process.env, variable);
      } else {
        process.env[variable] = previous;
      }
    }
  });

  it('runs only the statement of the cursor, and asks before a risky one', async function () {
    if ((await requireExecutable(services))?.canChooseStatements !== true) {
      this.skip();
    }
    // The last one would fail if it ran: the table does not exist, and the answer is always no.
    const sql = "select {missing} as a;\r\nselect '😀;' as b; select 3 as c;\r\ndelete from luck_no_such_table;\r\n";
    const uri = await openFile('sentencias.sql', sql);
    const editor = vscode.window.activeTextEditor;
    assert.ok(editor);
    editor.selection = new vscode.Selection(1, 24, 1, 24);
    const outcome = await fileRunner.runStatement();
    assert.equal(outcome?.kind, 'completed');
    assert.deepEqual(outcome.statements.map(({ number, line }) => [number, line]), [[3, 2]]);
    assert.deepEqual(services.results.shown?.map(({ table }) => table?.rows), [[['3']]]);

    // Every row in a file, although the table would show only two.
    const downloads = path.join(folder, 'downloads');
    mkdirSync(downloads);
    await settings().update('maxRows', 2, vscode.ConfigurationTarget.Global);
    const saver = new FileRunner({ ...services, downloadsFolder: () => downloads }, storageFolder, undefined, () => Promise.resolve(false));
    await openFile('guardar.sql', 'select 1 as n union all select 2 union all select 3;\n');
    assert.equal((await saver.saveStatement(undefined, false))?.kind, 'completed');
    await settings().update('maxRows', undefined, vscode.ConfigurationTarget.Global);
    const [saved = ''] = readdirSync(downloads);
    assert.match(saved, /^\d{8}-\d{6}\.csv$/);
    assert.equal(readFileSync(path.join(downloads, saved), 'utf8').trim().split(/\r?\n/).length, 4);
    if ((await requireExecutable(services))?.canProtectFormulas === true) {
      rmSync(path.join(downloads, saved));
      await openFile('formulas.sql', "select '=1+1' as t, '-5' as n;\n");
      assert.equal((await saver.saveStatement(undefined, false))?.kind, 'completed');
      const [protectedFile = ''] = readdirSync(downloads);
      assert.match(readFileSync(path.join(downloads, protectedFile), 'utf8'), /^t[,;]n\r?\n'=1\+1[,;]-5\r?\n$/);
    }
    assert.deepEqual(readdirSync(path.join(storageFolder, 'runs')), []);
    await vscode.window.showTextDocument(uri);

    const starts = runner.starts;
    for (const run of [() => fileRunner.runActiveFile(uri), () => fileRunner.runStatement(uri)]) {
      const current = vscode.window.activeTextEditor;
      assert.ok(current);
      current.selection = new vscode.Selection(2, 0, 2, 0);
      const warnings = answerWith(undefined);
      await withWindow({ showWarningMessage: warnings.dialog }, async () => {
        assert.equal(await run(), undefined);
      });
      assert.match((warnings.calls[0]?.[1] as vscode.MessageOptions).detail ?? '', /^Line 3: UPDATE or DELETE without WHERE/);
    }
    // Nothing started: the review of the file was already known.
    assert.equal(runner.starts, starts);
  });

  it('runs a text that is not saved, with its parameters and its cursor', async function () {
    if ((await requireExecutable(services))?.canChooseStatements !== true) {
      this.skip();
    }
    const uri = await openFile('sin guardar.sql', 'select 1 as a;\n');
    const editor = vscode.window.activeTextEditor;
    assert.ok(editor);
    await editor.edit((edit) => {
      edit.insert(new vscode.Position(1, 0), "select {texto:str} as b, '😀' as c;\n");
    });
    services.edits.set(uri.fsPath, '{texto:str}', 'niño');
    editor.selection = new vscode.Selection(1, 2, 1, 2);
    assert.equal((await fileRunner.runStatement())?.kind, 'completed');
    assert.deepEqual(services.results.shown?.map(({ table }) => table?.rows), [[['niño', '😀']]]);
    assert.equal(readFileSync(uri.fsPath, 'utf8'), 'select 1 as a;\n');
    assert.deepEqual(readdirSync(path.join(storageFolder, 'runs')), []);
    await vscode.commands.executeCommand('workbench.action.revertAndCloseActiveEditor');
  });

  it('tells a data source that does not exist', async () => {
    await services.dataSource.set('LUCK_NO_SUCH_SOURCE');
    assert.equal((await run('demo.sql', 'select 1 as a;\n'))?.kind, 'not-connected');
  });

  it('cancels a run', async function () {
    if (slowSql === '') {
      this.skip();
    }
    // The first run checks the program, so that the next start is the one of the slow file.
    assert.equal((await run('demo.sql', 'select 1 as a;\n'))?.kind, 'completed');
    const before = runner.starts;
    const running = run('lento.sql', `select 1 as a;\n${slowSql};\nselect 2 as b;\n`);
    while (runner.starts === before) {
      await wait(20);
    }
    // Long enough for LUCK to connect and send the statement.
    await wait(3000);
    fileRunner.cancel();
    const outcome = await running;
    // On Windows, only the option lets LUCK confirm the end.
    if (process.platform === 'win32' && (await requireExecutable(services))?.canStop !== true) {
      assert.equal(outcome?.kind, 'unknown');
      return;
    }
    assert.equal(outcome?.kind, 'cancelled');
    assert.deepEqual(outcome.statements.map(({ status }) => status), ['executed', 'stopped', 'not-run']);
  });
});
