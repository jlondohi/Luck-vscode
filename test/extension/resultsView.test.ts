import * as assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { ResultsView, toClipboard } from '../../src/results/resultsView';
import { RunResults } from '../../src/results/runResults';
import type { StatementResult } from '../../src/summary/runSummary';
import { statement } from '../fixtures';
import { withWindow } from './windowAnswers';

/** A webview that keeps the page and never draws it. */
class FakeWebviewView {
  readonly webview = { html: '', options: {} as vscode.WebviewOptions };
  onDidDispose(): vscode.Disposable {
    return new vscode.Disposable(() => undefined);
  }
}

describe('table of results', () => {
  let folder: string;
  let log: vscode.LogOutputChannel;
  let results: RunResults;
  let view: ResultsView;
  let page: FakeWebviewView;
  let commands: Map<string, (...args: unknown[]) => Promise<void>>;
  let focused: unknown[][];

  beforeEach(async () => {
    folder = mkdtempSync(path.join(tmpdir(), 'luck table ñ-'));
    mkdirSync(path.join(folder, 'output'));
    log = vscode.window.createOutputChannel('LUCK table tests', { log: true });
    results = new RunResults(log);
    commands = new Map();
    focused = [];
    // The extension under test already registered the real ones.
    const { registerCommand } = vscode.commands;
    const nothing = new vscode.Disposable(() => undefined);
    Object.assign(vscode.commands, {
      registerCommand: (name: string, run: (...args: unknown[]) => Promise<void>) => {
        commands.set(name, run);
        return nothing;
      }
    });
    try {
      await withWindow({ registerWebviewViewProvider: () => nothing }, () => {
        view = new ResultsView(results);
        return Promise.resolve();
      });
    } finally {
      Object.assign(vscode.commands, { registerCommand });
    }
    page = new FakeWebviewView();
    view.resolveWebviewView(page as unknown as vscode.WebviewView);
  });

  afterEach(() => {
    view.dispose();
    results.dispose();
    log.dispose();
    rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });

  /** Ends a run with these files, and waits until the view asks to be shown or has no files. */
  async function finish(files: { text: string; values?: Partial<StatementResult> }[]): Promise<void> {
    const outputFolder = path.join(folder, 'output');
    const statements = files.map(({ text, values }, index) => {
      const output = path.join(outputFolder, `rows-0${index + 1}.csv`);
      writeFileSync(output, text);
      return statement({ number: index + 1, output, ...values });
    });
    const { executeCommand } = vscode.commands;
    const shown = new Promise<void>((resolve) => {
      Object.assign(vscode.commands, {
        executeCommand: (...args: unknown[]) => {
          focused.push(args);
          resolve();
          return Promise.resolve();
        }
      });
    });
    try {
      await results.load({ folder, summaryFile: '', outputFolder }, statements, 10_000);
      await shown;
    } finally {
      Object.assign(vscode.commands, { executeCommand });
    }
  }

  const show = async (...args: unknown[]): Promise<void> => commands.get('luck.results.show')?.(...args);

  it('shows the rows after a run, without taking the focus', async () => {
    assert.match(page.webview.html, /Run a SQL file/);
    await finish([{ text: 'texto;n\n"Bogotá; niño";42\n', values: { rows: 1 } }]);
    assert.match(page.webview.html, /<th scope="col" title="texto">texto<\/th>/);
    assert.match(page.webview.html, />Bogotá; niño<\/td><td title="42">42<\/td>/);
    assert.deepEqual(focused, [['luck.results.focus', { preserveFocus: true }]]);
  });

  it('uses the separator and the types that LUCK tells', async () => {
    const columns = [{ name: 'a,b', numeric: false }, { name: 'n', numeric: true }];
    await finish([{ text: 'a,b;n\nx;1,5\n', values: { separator: ';', columns } }]);
    assert.match(page.webview.html, /<td title="x">x<\/td><td class="number" title="1,5">1,5<\/td>/);
  });

  it('writes the names and the values as text, in a page without scripts', async () => {
    const attack = `<img src=x onerror=alert(1)><script>alert(1)</script><a href='command:x'>"&`;
    const field = `"${attack.replaceAll('"', '""')}"`;
    await finish([{ text: `${field}\n${field}\n`, values: { warnings: [{ column: attack, textNumber: 'not-finite' }] } }]);
    const { html, options } = page.webview;
    assert.doesNotMatch(html, /<img|<script|href='/);
    assert.equal(html.split('&#60;img').length - 1, 5);
    assert.match(html, /default-src 'none'; style-src 'nonce-[0-9a-f]{32}';"/);
    assert.equal(options.enableScripts, false);
    assert.deepEqual(options.enableCommandUris, ['luck.results.show', 'luck.results.copy']);
    const links = [...html.matchAll(/href="([^"?]+)/g)].map((match) => match[1]);
    assert.ok(links.length > 0 && links.every((target) => target === 'command:luck.results.show' || target === 'command:luck.results.copy'));
  });

  it('changes the statement and the page', async () => {
    const rows = Array.from({ length: 450 }, (...[, index]: [unknown, number]) => `v${index + 1}`).join('\n');
    await finish([
      { text: 'a\n1\n', values: { rows: 1 } },
      { text: `n\n${rows}\n`, values: { rows: 450, truncated: true } }
    ]);
    assert.match(page.webview.html, /Statement 2 \(line 1\), partial/);
    assert.doesNotMatch(page.webview.html, /Next rows/);

    await show(1, 0);
    assert.match(page.webview.html, /First 450 rows \(partial result: there are more\) · Showing 1 to 200\./);
    assert.match(page.webview.html, /Next rows/);
    assert.doesNotMatch(page.webview.html, /Previous rows|v201</);
    await show(1, 2);
    assert.match(page.webview.html, /Showing 401 to 450\..*Previous rows/);
    assert.match(page.webview.html, />v450</);
    assert.doesNotMatch(page.webview.html, /Next rows/);
    // Out of range, or of another type: never an error.
    await show(1, 99);
    assert.match(page.webview.html, />v450</);
    await show('x', {});
    assert.match(page.webview.html, />v450</);
  });

  it('replaces the rows of the run before', async () => {
    await finish([{ text: 'a\nold\n' }]);
    await finish([{ text: 'a\nnew\n' }]);
    assert.match(page.webview.html, />new</);
    assert.doesNotMatch(page.webview.html, />old</);
  });

  it('does not read a file outside the folder of the run', async () => {
    const outside = path.join(folder, 'outside.csv');
    writeFileSync(outside, 'secret\n1\n');
    await finish([{ text: 'a\n1\n' }, { text: '', values: { output: outside } }]);
    await show(1, 0);
    assert.match(page.webview.html, /could not be shown/);
    assert.doesNotMatch(page.webview.html, /secret/);
  });

  it('names each column that is kept as text, and why', async () => {
    const reasons = ['too-many-digits', 'not-finite', 'not-convertible', 'later-reason'];
    await finish([{ text: 'a\n1\n', values: { warnings: reasons.map((textNumber, index) => ({ column: `c${index}`, textNumber })) } }]);
    const notes = [...page.webview.html.matchAll(/<li>Column c\d: ([^<]+)<\/li>/g)].map((match) => match[1]);
    assert.equal(new Set(notes).size, 4);
  });

  it('copies the table as a spreadsheet reads it', () => {
    const table = { columns: ['a', 'b'], rows: [['1', 'x\ty'], ['say "hi"', '']], hasMore: false, bytes: 0 };
    assert.equal(toClipboard(table), 'a\tb\r\n1\t"x\ty"\r\n"say ""hi"""\t');
  });

  it('tells a run without rows', async () => {
    await results.load({ folder, summaryFile: '', outputFolder: path.join(folder, 'output') }, [statement()], 10);
    assert.match(page.webview.html, /The last run has no rows/);
  });

  it('is a view of the window', async () => {
    await vscode.commands.executeCommand('luck.results.focus', { preserveFocus: true });
  });
});
