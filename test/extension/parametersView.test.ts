import * as assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { ParametersView, type FormItem } from '../../src/commands/parametersView';
import { toParameterText } from '../../src/commands/parameterValues';
import { FileRunner } from '../../src/commands/runCommands';
import { saveExecutablePath } from '../../src/configuration/extensionSettings';
import { statement, summaryText } from '../fixtures';
import { SimulatedLuck, valueOf } from './simulatedLuck';
import { createTestServices, type TestServices } from './testServices';
import { answerWith, withWindow } from './windowAnswers';

const nothing = new vscode.Disposable(() => undefined);
const mediaFolder = vscode.Uri.file(path.resolve(__dirname, '..', '..', '..', 'media'));

/** A form that keeps what it is told to draw, and sends what a person would write. */
class FakeForm {
  visible = true;
  text = '';
  items: FormItem[] = [];
  focused: string[] = [];
  send: (message: unknown) => void = () => undefined;
  readonly webview = {
    html: '',
    options: {} as vscode.WebviewOptions,
    asWebviewUri: (uri: vscode.Uri) => uri,
    onDidReceiveMessage: (listener: (message: unknown) => void) => {
      this.send = listener;
      return nothing;
    },
    postMessage: (message: { type: string; text: string; items: FormItem[]; key: string }) => {
      if (message.type === 'draw') {
        this.text = message.text;
        this.items = message.items;
      } else {
        this.focused.push(message.key);
      }
      return Promise.resolve(true);
    }
  };
  onDidChangeVisibility = () => nothing;
  onDidDispose = () => nothing;
}

describe('view of the parameters', () => {
  let folder: string;
  let storage: string;
  let sqlFile: string;
  let editor: vscode.TextEditor;
  let luck: SimulatedLuck;
  let services: TestServices;
  let view: ParametersView;
  let form: FakeForm;
  let commands: Map<string, (...args: unknown[]) => Promise<void> | undefined>;
  let status: { text: string; visible: boolean; show(): void; hide(): void; dispose(): void };
  let opened: unknown[][];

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
    editor = await vscode.window.showTextDocument(vscode.Uri.file(path.join(folder, 'report.sql')));
    sqlFile = editor.document.uri.fsPath;

    commands = new Map();
    // The extension under test already registered the real ones.
    const { registerCommand } = vscode.commands;
    Object.assign(vscode.commands, {
      registerCommand: (name: string, run: (...args: unknown[]) => Promise<void>) => {
        commands.set(name, run);
        return nothing;
      }
    });
    status = {
      text: '', visible: false,
      show() {
        this.visible = true;
      },
      hide() {
        this.visible = false;
      },
      dispose: () => undefined
    };
    try {
      await withWindow({ registerWebviewViewProvider: () => nothing, createStatusBarItem: () => status }, () => {
        view = new ParametersView(services, storage, mediaFolder);
        return Promise.resolve();
      });
    } finally {
      Object.assign(vscode.commands, { registerCommand });
    }
    form = new FakeForm();
    view.resolveWebviewView(form as unknown as vscode.WebviewView);
    opened = [];
    await refresh();
  });

  afterEach(async () => {
    view.dispose();
    await vscode.commands.executeCommand('workbench.action.revertAndCloseActiveEditor');
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
    await vscode.workspace.getConfiguration('luck').update('executablePath', undefined, vscode.ConfigurationTarget.Global);
    services.dispose();
    rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });

  /** Reads the parameters again, and records when the view asks to be opened. */
  async function refresh(): Promise<void> {
    const { executeCommand } = vscode.commands;
    Object.assign(vscode.commands, {
      executeCommand: (...args: unknown[]) => {
        opened.push(args);
        return Promise.resolve();
      }
    });
    try {
      await view.refresh();
    } finally {
      Object.assign(vscode.commands, { executeCommand });
    }
  }

  const shown = (): string[] => form.items.map(({ key, value, status }) => `${key} [${value}] ${status}`.trimEnd());

  async function write(key: string, value: unknown): Promise<void> {
    form.send({ type: 'edit', key, value });
    await view.refresh();
  }

  function leftFiles(): string[] {
    return readdirSync(storage, { recursive: true, encoding: 'utf8' });
  }

  it('is a form with one script of the extension and nothing from outside', () => {
    const { html, options } = form.webview;
    assert.match(html, /default-src 'none'; style-src 'nonce-([0-9a-f]{32})'; script-src 'nonce-\1';"/);
    assert.equal(html.split('<script').length - 1, 1);
    assert.match(html, /src="[^"]*parametersView\.js"/);
    assert.deepEqual(options.localResourceRoots?.map(String), [mediaFolder.toString()]);
    assert.notEqual(options.enableCommandUris, true);
  });

  it('tells the missing values and the defaults before a run', async () => {
    assert.deepEqual(shown(), ['{a} [] value missing', '{b=1} [] by default']);
    assert.equal(form.items[1]?.placeholder, '1');
    assert.equal(form.text, 'report.sql');
    assert.equal(luck.runs.length, 0);
    await write('{a}', 'bad');
    assert.deepEqual(shown(), ['{a} [bad] not valid: does not fit', '{b=1} [] by default']);
    assert.deepEqual(form.items.map(({ isWrong }) => isWrong), [true, false]);
  });

  it('accepts only a text for a parameter that it showed', async () => {
    for (const message of [
      undefined, 'x', {}, { type: 'edit', key: '{other}', value: 'x' }, { type: 'edit', key: '{a}', value: 5 },
      { type: 'edit', key: '{a}', value: 'x'.repeat(1_000_001) }, { type: 'run', key: '{a}', value: 'x' }
    ]) {
      form.send(message);
    }
    // The same value that is shown is not an edit.
    form.send({ type: 'edit', key: '{a}', value: '' });
    form.send({ type: 'edit', key: '{b=1}', value: '' });
    await view.refresh();
    assert.equal(services.edits.get(sqlFile).size, 0);
  });

  it('follows the text that is not saved, and leaves no copy of it', async () => {
    let read = '';
    luck.onStart = ([option, file]) => {
      if (option === '--list-params') {
        read = readFileSync(file ?? '', 'utf8');
      }
    };
    await editor.edit((edit) => {
      edit.insert(new vscode.Position(0, 0), '-- {new}\n');
    });
    luck.parameters = ['{new}'];
    // Nobody refreshes: the view does it when the person stops writing.
    while (form.items[0]?.key !== '{new}') {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    assert.equal(read, editor.document.getText());
    assert.equal(readFileSync(sqlFile, 'utf8'), 'select {a};\n');
    assert.deepEqual(leftFiles(), ['runs']);
  });

  it('opens once for each file with parameters, and the status bar always tells them', async () => {
    const open = ['luck.parameters.focus', { preserveFocus: true }];
    // The view was visible, so nothing had to open.
    assert.deepEqual([opened, status.visible, status.text], [[], true, '$(warning) Parameters to complete: 1']);
    // The person closed it: this file does not open it again, but the status bar goes on.
    form.visible = false;
    await write('{a}', 'x');
    await refresh();
    assert.deepEqual([opened, status.visible, status.text], [[], true, '$(symbol-parameter) Parameters: 2']);

    const other = path.join(folder, 'other.sql');
    writeFileSync(other, 'select 1;\n');
    luck.parameters = [];
    const second = await vscode.window.showTextDocument(vscode.Uri.file(other), { preview: false });
    await refresh();
    assert.deepEqual([opened, status.visible], [[], false]);
    // It gets its first parameter while the person writes.
    luck.parameters = ['{new}'];
    await second.edit((edit) => {
      edit.insert(new vscode.Position(0, 0), '-- {new}\n');
    });
    await refresh();
    await refresh();
    assert.deepEqual([opened, status.visible], [[open], true]);

    // Another kind of file has no parameters to tell.
    await vscode.window.showTextDocument(await vscode.workspace.openTextDocument({ content: 'x' }));
    while (status.visible) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    await vscode.window.showTextDocument(second.document);
    await vscode.commands.executeCommand('workbench.action.revertAndCloseActiveEditor');
  });

  it('uses the written values in a run, and leaves no copy of them', async () => {
    const text = "O'Brien\n😀";
    await write('{a}', text);
    assert.deepEqual(shown(), [`{a} [${text}] not saved`, '{b=1} [] by default']);
    assert.equal(form.items[0]?.isList, true);
    let used = '';
    luck.onRun = (args, end) => {
      used = readFileSync(valueOf(args, '--params-file'), 'utf8');
      writeFileSync(valueOf(args, '--summary'), summaryText(0, [statement()]));
      end(0);
    };
    await vscode.window.showTextDocument(vscode.Uri.file(sqlFile));
    assert.equal((await new FileRunner(services, storage).runActiveFile())?.kind, 'completed');
    assert.deepEqual(JSON.parse(used), { '{a}': text });
    assert.deepEqual(leftFiles(), ['runs']);
  });

  it('takes the user to the value that a run needs, instead of running', async () => {
    luck.onRun = (...[, end]) => {
      end(2);
    };
    const messages = answerWith(undefined);
    const errors = answerWith(undefined);
    const runner = new FileRunner(services, storage, (document, key) => view.ask(document, key));
    await withWindow({ showWarningMessage: messages.dialog, showErrorMessage: errors.dialog }, async () => {
      assert.equal((await runner.runActiveFile())?.kind, 'refused');
      // Only the one without a value: the other has a default.
      assert.match(String(messages.calls[0]?.[0]), /^Nothing was executed\..*: \{a\}$/);
      assert.deepEqual(form.focused, ['{a}']);
      assert.equal(errors.calls.length, 0);

      // Refused for another reason: LUCK tells it.
      await write('{a}', 'x');
      await vscode.window.showTextDocument(vscode.Uri.file(sqlFile));
      assert.equal((await runner.runActiveFile())?.kind, 'refused');
    });
    assert.equal(messages.calls.length, 1);
    assert.match(String(errors.calls[0]?.[0]), /executed nothing/);
    runner.dispose();
  });

  it('replaces the values of the chosen file, and an empty one uses the default', async () => {
    const file = path.join(folder, 'values.sqlp');
    writeFileSync(file, toParameterText(new Map([['{a}', 'from file'], ['{b=1}', '2']])));
    await services.parameters.set(sqlFile, file);
    await view.refresh();
    assert.deepEqual(shown(), ['{a} [from file]', '{b=1} [2]']);
    assert.equal(form.text, 'report.sql, with the values of values.sqlp');
    await write('{b=1}', '');
    assert.deepEqual(shown(), ['{a} [from file]', '{b=1} [] by default']);
    assert.match(readFileSync(file, 'utf8'), /"2"/);
    await commands.get('luck.discardParameters')?.();
    await view.refresh();
    assert.deepEqual(shown(), ['{a} [from file]', '{b=1} [2]']);
  });

  it('saves the values only where the user chooses, and then uses that file', async () => {
    await write('{a}', 'x');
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
    assert.deepEqual([shown(), form.text], [[], 'report.sql has no parameters.']);
  });

  it('escapes the characters that a YAML reader would change', () => {
    const text = toParameterText(new Map([['{a}', '\u007f\u0085é😀']]));
    assert.ok(text.includes('\\u007f\\u0085é😀'));
    assert.deepEqual(JSON.parse(text), { '{a}': '\u007f\u0085é😀' });
  });
});
