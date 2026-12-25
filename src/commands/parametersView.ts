import * as path from 'node:path';
import * as vscode from 'vscode';
import type { CliProcess } from '../cli/cliRunner';
import { companionOf } from '../cli/parameterFile';
import type { SqlParameter } from '../summary/parameterList';
import { findExecutable, requireExecutable } from './executableCommands';
import { readParameters, readValues, toParameterText } from './parameterValues';
import type { CommandServices } from './services';

const viewId = 'luck.parameters';
const editCommand = 'luck.editParameter';
/** Going through several files quickly starts LUCK only for the last one. */
const refreshDelayMs = 250;
const maxLabelLength = 200;

function isFileWith(document: vscode.TextDocument | undefined, extensions: readonly string[]): boolean {
  return document?.uri.scheme === 'file' && extensions.includes(path.extname(document.uri.fsPath).toLowerCase());
}

/** One line, because a value can have several. */
function toLine(text: string): string {
  const line = text.replace(/\s+/g, ' ');
  return line.length > maxLabelLength ? `${line.slice(0, maxLabelLength)}...` : line;
}

function describe({ value, missing, problem, origin }: SqlParameter, isEdited: boolean): string {
  if (missing) {
    return vscode.l10n.t('value missing');
  }
  const shown = toLine(value ?? '');
  if (problem !== null) {
    return vscode.l10n.t('{0} (not valid: {1})', shown, toLine(problem));
  }
  if (origin === 'default') {
    return vscode.l10n.t('{0} (default)', shown);
  }
  return isEdited ? vscode.l10n.t('{0} (not saved)', shown) : shown;
}

/**
 * Shows the parameters of the active .sql file. LUCK finds them: while the view is visible, it is
 * started when the file changes or is saved, and it neither connects nor executes anything.
 */
export class ParametersView implements vscode.TreeDataProvider<SqlParameter>, vscode.Disposable {
  private readonly changed = new vscode.EventEmitter<void>();
  readonly onDidChangeTreeData = this.changed.event;
  private readonly tree: vscode.TreeView<SqlParameter>;
  private readonly subscriptions: vscode.Disposable;
  private sqlFile: string | undefined;
  private items: readonly SqlParameter[] = [];
  private timer: NodeJS.Timeout | undefined;
  private process: CliProcess | undefined;
  /** Counts the refreshes, so that a slow answer does not replace a later one. */
  private change = 0;

  constructor(private readonly services: CommandServices, private readonly storageFolder: string) {
    this.tree = vscode.window.createTreeView(viewId, { treeDataProvider: this });
    const refresh = (): void => {
      this.schedule();
    };
    this.subscriptions = vscode.Disposable.from(
      this.tree,
      this.changed,
      this.tree.onDidChangeVisibility(refresh),
      services.edits.onDidChange(refresh),
      services.parameters.onDidChange(refresh),
      vscode.window.onDidChangeActiveTextEditor((editor) => {
        // The panel and the files of parameters keep the last .sql file.
        if (isFileWith(editor?.document, ['.sql'])) {
          this.schedule();
        }
      }),
      vscode.workspace.onDidSaveTextDocument((document) => {
        if (isFileWith(document, ['.sql', '.sqlp'])) {
          this.schedule();
        }
      }),
      vscode.workspace.onDidChangeConfiguration((event) => {
        if (event.affectsConfiguration('luck.executablePath')) {
          this.schedule();
        }
      }),
      vscode.workspace.onDidGrantWorkspaceTrust(refresh),
      vscode.commands.registerCommand(editCommand, (item: unknown) => this.edit(item)),
      vscode.commands.registerCommand('luck.saveParameters', () => this.save()),
      vscode.commands.registerCommand('luck.discardParameters', () => {
        if (this.sqlFile !== undefined) {
          services.edits.clear(this.sqlFile);
        }
      })
    );
    this.schedule();
  }

  getTreeItem(parameter: SqlParameter): vscode.TreeItem {
    const { key, type, missing, problem } = parameter;
    const isEdited = this.sqlFile !== undefined && this.services.edits.get(this.sqlFile).has(key);
    const item = new vscode.TreeItem(toLine(key));
    item.description = describe(parameter, isEdited);
    item.tooltip = type === null ? key : vscode.l10n.t('{0}, of type {1}', key, type);
    item.iconPath = new vscode.ThemeIcon(missing || problem !== null ? 'warning' : 'symbol-parameter');
    item.accessibilityInformation = { label: `${key}: ${item.description}` };
    item.command = { command: editCommand, title: vscode.l10n.t('Edit Value'), arguments: [parameter] };
    return item;
  }

  getChildren(parent?: SqlParameter): SqlParameter[] {
    return parent === undefined ? [...this.items] : [];
  }

  dispose(): void {
    clearTimeout(this.timer);
    this.change += 1;
    this.process?.terminate();
    this.subscriptions.dispose();
  }

  private schedule(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      void this.refresh();
    }, refreshDelayMs);
  }

  /** Updates the view. Nothing starts while it is hidden. */
  async refresh(): Promise<void> {
    this.change += 1;
    const { change } = this;
    this.process?.terminate();
    if (!this.tree.visible) {
      return;
    }
    const document = vscode.window.activeTextEditor?.document;
    if (document !== undefined && isFileWith(document, ['.sql'])) {
      this.sqlFile = document.uri.fsPath;
    }
    const { items, message } = await this.load(this.sqlFile);
    if (change === this.change) {
      this.items = items;
      this.tree.message = message;
      this.changed.fire();
    }
  }

  private async load(sqlFile: string | undefined): Promise<{ items: SqlParameter[]; message: string }> {
    const only = (message: string): { items: SqlParameter[]; message: string } => ({ items: [], message });
    if (!vscode.workspace.isTrusted) {
      return only(vscode.l10n.t('LUCK runs only in a trusted workspace.'));
    }
    if (sqlFile === undefined) {
      return only(vscode.l10n.t('Open a .sql file to see its parameters.'));
    }
    const program = await findExecutable(this.services);
    if (program === undefined) {
      return only(vscode.l10n.t('Select the command line program of LUCK first.'));
    }
    if (!program.canListParameters) {
      return only(vscode.l10n.t('This version of LUCK cannot list the parameters. Update LUCK, or select a parameter file.'));
    }
    const name = path.basename(sqlFile);
    let items: SqlParameter[] | undefined;
    let started: CliProcess | undefined;
    try {
      items = await readParameters(program, this.services, sqlFile, this.storageFolder, (process) => {
        started = process;
        this.process = process;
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

  private async edit(item: unknown): Promise<void> {
    const { sqlFile } = this;
    // The command can also come from a menu or a shortcut, without a parameter.
    const parameter = this.items.find((known) => known === item);
    if (sqlFile === undefined || parameter === undefined) {
      return;
    }
    const { key, type, value, origin, defaultValue } = parameter;
    const hints = [
      type === null ? vscode.l10n.t('The value is written in the query as it is.') : vscode.l10n.t('Type: {0}.', type),
      ...(defaultValue === null ? [] : [vscode.l10n.t('Leave it empty to use {0}.', defaultValue)])
    ];
    const written = await vscode.window.showInputBox({
      title: vscode.l10n.t('Value of {0}', toLine(key)),
      prompt: hints.join(' '),
      value: origin === 'default' ? '' : (value ?? '')
    });
    if (written !== undefined) {
      this.services.edits.set(sqlFile, key, written);
    }
  }

  /** Saves the values in a file that the user chooses, and uses it from then on. */
  private async save(): Promise<void> {
    const { sqlFile } = this;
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
