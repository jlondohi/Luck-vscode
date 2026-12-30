import { randomBytes } from 'node:crypto';
import * as path from 'node:path';
import * as vscode from 'vscode';
import type { CliProcess } from '../cli/cliRunner';
import { companionOf, fileKey } from '../cli/parameterFile';
import { escapeHtml } from '../results/resultsView';
import type { SqlParameter } from '../summary/parameterList';
import { findExecutable, requireExecutable } from './executableCommands';
import { readParameters, readValues, toParameterText } from './parameterValues';
import type { CommandServices } from './services';

export const parametersViewId = 'luck.parameters';
/** Going through several files quickly starts LUCK only for the last one. */
const refreshDelayMs = 250;
/** While a text is being written, LUCK is started only when the person stops. */
const writingDelayMs = 600;
const maxTextLength = 300;
/** A value is written by hand: a longer one does not come from the form. */
const maxValueLength = 1_000_000;

/** A row of the form, as the page receives it. */
export interface FormItem {
  readonly key: string;
  readonly isList: boolean;
  readonly value: string;
  readonly placeholder: string;
  readonly status: string;
  readonly isWrong: boolean;
}

function isFileWith(document: vscode.TextDocument | undefined, extensions: readonly string[]): boolean {
  return document?.uri.scheme === 'file' && extensions.includes(path.extname(document.uri.fsPath).toLowerCase());
}

/** One line, because the text of a problem can have several. */
function toLine(text: string): string {
  const line = text.replace(/\s+/g, ' ');
  return line.length > maxTextLength ? `${line.slice(0, maxTextLength)}...` : line;
}

function toFormItem({ key, type, defaultValue, value, origin, missing, problem }: SqlParameter, isEdited: boolean): FormItem {
  let status = '';
  if (missing) {
    status = vscode.l10n.t('value missing');
  } else if (problem !== null) {
    status = vscode.l10n.t('not valid: {0}', toLine(problem));
  } else if (origin === 'default') {
    status = vscode.l10n.t('by default');
  } else if (isEdited) {
    status = vscode.l10n.t('not saved');
  }
  return {
    key,
    isList: type === 'list' || type === 'numlist' || (value?.includes('\n') ?? false),
    value: origin === 'default' ? '' : (value ?? ''),
    placeholder: defaultValue ?? '',
    status,
    isWrong: missing || problem !== null
  };
}

const style = `
  body { margin: 0; padding: 4px 12px 8px; color: var(--vscode-foreground); font-family: var(--vscode-font-family); font-size: var(--vscode-font-size); }
  #message { margin: 0 0 6px; color: var(--vscode-descriptionForeground); }
  #list { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 8px 16px; }
  .parameter { display: grid; gap: 2px; align-content: start; }
  label { font-family: var(--vscode-editor-font-family); overflow-wrap: anywhere; }
  input, textarea { box-sizing: border-box; width: 100%; padding: 3px 6px; font: inherit; font-family: var(--vscode-editor-font-family); color: var(--vscode-input-foreground);
    background: var(--vscode-input-background); border: 1px solid var(--vscode-input-border, var(--vscode-panel-border)); border-radius: 2px; resize: vertical; }
  input::placeholder, textarea::placeholder { color: var(--vscode-input-placeholderForeground); }
  input:focus, textarea:focus { outline: 1px solid var(--vscode-focusBorder); outline-offset: -1px; }
  .status { min-height: 1.3em; font-size: 0.9em; color: var(--vscode-descriptionForeground); overflow-wrap: anywhere; }
  .wrong input, .wrong textarea { border-color: var(--vscode-inputValidation-warningBorder); }
  .wrong .status { color: var(--vscode-foreground); }`;

/**
 * Shows the parameters of the active .sql file in a form. LUCK finds them: it is started when the
 * text or the values change, and it neither connects nor executes anything. The page has one script
 * of the extension, which draws the form.
 *
 * A closed view would hide that a file needs values: it opens the first time that a file has
 * parameters, without taking the focus, and the status bar always tells how many are missing.
 */
export class ParametersView implements vscode.WebviewViewProvider, vscode.Disposable {
  private readonly subscriptions: vscode.Disposable;
  private view: vscode.WebviewView | undefined;
  private document: vscode.TextDocument | undefined;
  private items: readonly SqlParameter[] = [];
  private message = '';
  /** The parameter that gets the focus the next time that the form is drawn. */
  private focusKey: string | undefined;
  /** Files that already opened the view. If the person closes it, it stays closed for them. */
  private readonly announced = new Set<string>();
  private readonly status = vscode.window.createStatusBarItem('luck.parameters', vscode.StatusBarAlignment.Right, 99);
  private timer: NodeJS.Timeout | undefined;
  private process: CliProcess | undefined;
  /** Counts the refreshes, so that a slow answer does not replace a later one. */
  private change = 0;

  constructor(
    private readonly services: CommandServices,
    private readonly storageFolder: string,
    private readonly mediaFolder: vscode.Uri
  ) {
    const refresh = (): void => {
      this.schedule(refreshDelayMs);
    };
    this.status.name = vscode.l10n.t('LUCK parameters');
    this.status.command = `${parametersViewId}.focus`;
    this.subscriptions = vscode.Disposable.from(
      this.status,
      services.edits.onDidChange(refresh),
      services.parameters.onDidChange(refresh),
      vscode.window.onDidChangeActiveTextEditor((editor) => {
        // The panel and the files of parameters keep the last .sql file.
        if (isFileWith(editor?.document, ['.sql'])) {
          refresh();
        }
        this.updateStatus();
      }),
      vscode.workspace.onDidChangeTextDocument(({ document, contentChanges }) => {
        if (contentChanges.length > 0 && document === this.document) {
          this.schedule(writingDelayMs);
        }
      }),
      vscode.workspace.onDidSaveTextDocument((document) => {
        if (isFileWith(document, ['.sqlp'])) {
          refresh();
        }
      }),
      vscode.workspace.onDidChangeConfiguration((event) => {
        if (event.affectsConfiguration('luck.executablePath')) {
          refresh();
        }
      }),
      vscode.workspace.onDidGrantWorkspaceTrust(refresh),
      vscode.window.registerWebviewViewProvider(parametersViewId, this),
      vscode.commands.registerCommand('luck.saveParameters', () => this.save()),
      vscode.commands.registerCommand('luck.discardParameters', () => {
        if (this.document !== undefined) {
          services.edits.clear(this.document.uri.fsPath);
        }
      })
    );
    refresh();
  }

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    view.webview.options = { enableScripts: true, enableForms: false, localResourceRoots: [this.mediaFolder] };
    view.webview.onDidReceiveMessage((message: unknown) => {
      this.receive(message);
    });
    view.onDidChangeVisibility(() => {
      this.schedule(0);
    });
    view.onDidDispose(() => {
      this.view = undefined;
    });
    const nonce = randomBytes(16).toString('hex');
    const script = view.webview.asWebviewUri(vscode.Uri.joinPath(this.mediaFolder, 'parametersView.js'));
    view.webview.html = `<!DOCTYPE html>
<html lang="${escapeHtml(vscode.env.language)}">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
<title>LUCK</title>
<style nonce="${nonce}">${style}</style>
</head>
<body><p id="message" role="status"></p><div id="list"></div><script nonce="${nonce}" src="${escapeHtml(script.toString())}"></script></body>
</html>`;
  }

  dispose(): void {
    clearTimeout(this.timer);
    this.change += 1;
    this.process?.terminate();
    this.subscriptions.dispose();
  }

  /** Shows the form with the focus on a parameter, so that the person writes its value there. */
  async ask(document: vscode.TextDocument, key: string): Promise<void> {
    this.document = document;
    this.focusKey = key;
    await vscode.commands.executeCommand(`${parametersViewId}.focus`);
    await this.refresh();
  }

  /** The page is not trusted: only a value for a parameter that it was given is accepted. */
  private receive(message: unknown): void {
    if (typeof message !== 'object' || message === null) {
      return;
    }
    const { type, key, value } = message as Record<string, unknown>;
    if (type === 'ready') {
      this.draw();
      this.schedule(0);
      return;
    }
    const parameter = this.items.find((item) => item.key === key);
    if (type !== 'edit' || this.document === undefined || parameter === undefined || typeof value !== 'string' || value.length > maxValueLength) {
      return;
    }
    const sqlFile = this.document.uri.fsPath;
    const shown = this.services.edits.get(sqlFile).get(parameter.key) ?? (parameter.origin === 'default' ? '' : (parameter.value ?? ''));
    if (value !== shown) {
      this.services.edits.set(sqlFile, parameter.key, value);
    }
  }

  private schedule(delayMs: number): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      void this.refresh();
    }, delayMs);
  }

  /** Reads the parameters again, also while the form is hidden: the status bar tells them. */
  async refresh(): Promise<void> {
    this.change += 1;
    const { change } = this;
    this.process?.terminate();
    const active = vscode.window.activeTextEditor?.document;
    if (active !== undefined && active !== this.document && isFileWith(active, ['.sql'])) {
      this.document = active;
    }
    const { items, message } = await this.load(this.document);
    if (change === this.change) {
      this.items = items;
      this.message = message;
      this.draw();
      this.updateStatus();
      await this.announce();
    }
  }

  /** Opens the view the first time that the active file has parameters. The editor keeps the focus. */
  private async announce(): Promise<void> {
    const { document, items, view } = this;
    if (document === undefined || items.length === 0 || document !== vscode.window.activeTextEditor?.document) {
      return;
    }
    const key = fileKey(document.uri.fsPath);
    if (this.announced.has(key)) {
      return;
    }
    this.announced.add(key);
    if (view?.visible !== true) {
      await vscode.commands.executeCommand(`${parametersViewId}.focus`, { preserveFocus: true });
    }
  }

  private updateStatus(): void {
    const { status, items, document } = this;
    if (items.length === 0 || document === undefined || document !== vscode.window.activeTextEditor?.document) {
      status.hide();
      return;
    }
    const wrong = items.filter(({ missing, problem }) => missing || problem !== null).length;
    const text =
      wrong === 0 ? vscode.l10n.t('Parameters: {0}', items.length) : vscode.l10n.t('Parameters to complete: {0}', wrong);
    status.text = `$(${wrong === 0 ? 'symbol-parameter' : 'warning'}) ${text}`;
    status.tooltip = vscode.l10n.t('Show the parameters of this file');
    status.accessibilityInformation = { label: text };
    status.show();
  }

  private draw(): void {
    const { view, document } = this;
    if (view === undefined) {
      return;
    }
    const edits = document === undefined ? undefined : this.services.edits.get(document.uri.fsPath);
    const items = this.items.map((item) => toFormItem(item, edits?.has(item.key) === true));
    void view.webview.postMessage({ type: 'draw', text: this.message, items });
    if (this.focusKey !== undefined && items.some(({ key }) => key === this.focusKey)) {
      void view.webview.postMessage({ type: 'focus', key: this.focusKey });
      this.focusKey = undefined;
    }
  }

  private async load(document: vscode.TextDocument | undefined): Promise<{ items: SqlParameter[]; message: string }> {
    const only = (message: string): { items: SqlParameter[]; message: string } => ({ items: [], message });
    if (!vscode.workspace.isTrusted) {
      return only(vscode.l10n.t('LUCK runs only in a trusted workspace.'));
    }
    if (document === undefined) {
      return only(vscode.l10n.t('Open a .sql file to see its parameters.'));
    }
    const program = await findExecutable(this.services);
    if (program === undefined) {
      return only(vscode.l10n.t('Select the command line program of LUCK first.'));
    }
    if (!program.canListParameters) {
      return only(vscode.l10n.t('This version of LUCK cannot list the parameters. Update LUCK, or select a parameter file.'));
    }
    const sqlFile = document.uri.fsPath;
    const name = path.basename(sqlFile);
    let items: SqlParameter[] | undefined;
    let started: CliProcess | undefined;
    try {
      items = await readParameters(program, this.services, sqlFile, this.storageFolder, {
        text: document.isDirty ? document.getText() : undefined,
        onStart: (process) => {
          started = process;
          this.process = process;
        }
      });
    } catch {
      // Without the error, whose text can have the paths.
      this.services.log.warn('Parameters: they could not be read');
    } finally {
      // A later refresh can have started its own.
      if (this.process === started) {
        this.process = undefined;
      }
    }
    if (items === undefined) {
      return only(vscode.l10n.t('LUCK could not read the parameters of {0} or its parameter file.', name));
    }
    const file = this.services.parameters.get(sqlFile);
    if (items.length === 0) {
      return only(vscode.l10n.t('{0} has no parameters.', name));
    }
    return {
      items,
      message: file === undefined ? name : vscode.l10n.t('{0}, with the values of {1}', name, path.basename(file))
    };
  }

  /** Saves the values in a file that the user chooses, and uses it from then on. */
  private async save(): Promise<void> {
    const sqlFile = this.document?.uri.fsPath;
    if (sqlFile === undefined || this.items.length === 0) {
      void vscode.window.showInformationMessage(vscode.l10n.t('There are no parameters to save.'));
      return;
    }
    const program = await requireExecutable(this.services);
    if (program === undefined) {
      return;
    }
    // VS Code asks before a file is replaced.
    const target = await vscode.window.showSaveDialog({
      title: vscode.l10n.t('Save the values of the parameters'),
      defaultUri: vscode.Uri.file(this.services.parameters.get(sqlFile) ?? companionOf(sqlFile)),
      filters: { 'LUCK (.sqlp)': ['sqlp'] }
    });
    if (target === undefined) {
      return;
    }
    try {
      const values = path.extname(target.fsPath).toLowerCase() === '.sqlp' ? await readValues(program, this.services, sqlFile) : undefined;
      if (values === undefined) {
        throw new Error('The values are not known');
      }
      await vscode.workspace.fs.writeFile(target, Buffer.from(toParameterText(values), 'utf8'));
    } catch {
      this.services.log.warn('Parameters: they could not be saved');
      void vscode.window.showErrorMessage(vscode.l10n.t('The parameters could not be saved.'));
      return;
    }
    await this.services.parameters.set(sqlFile, target.fsPath);
    this.services.edits.clear(sqlFile);
  }
}
