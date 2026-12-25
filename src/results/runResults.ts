import * as path from 'node:path';
import * as vscode from 'vscode';
import { isSavedOutput, type RunFolder } from '../cli/runFolder';
import type { StatementResult } from '../summary/runSummary';

/** Makes a name fit for a list or the status bar, where "$(" would be drawn as an icon. */
export function toLabel(text: string): string {
  return text.replaceAll('$(', '$ (');
}

/** Why LUCK saved a column of numbers as text. */
export function describeReason(reason: string): string {
  switch (reason) {
    case 'too-many-digits':
      return vscode.l10n.t('saved as text: numbers with too many digits');
    case 'not-finite':
      return vscode.l10n.t('saved as text: values that are not finite numbers');
    case 'not-convertible':
      return vscode.l10n.t('saved as text: numbers that could not be converted');
    default:
      return vscode.l10n.t('saved as text');
  }
}

function describeRows(rows: number | null, truncated: boolean): string {
  if (rows === null) {
    return '';
  }
  return truncated
    ? vscode.l10n.t('Rows: {0} (partial result: there are more)', rows)
    : vscode.l10n.t('Rows: {0}', rows);
}

/** A file of the run, or one of its columns with a warning; both open the file. */
export interface ResultItem extends vscode.QuickPickItem {
  readonly file: string;
}

/** A file of the run whose path was checked. */
export interface SavedResult {
  readonly file: string;
  readonly statement: StatementResult;
  readonly title: string;
  /** The number of rows as text, or empty when it is not known. */
  readonly rows: string;
}

/** The rows that the last run of this window saved. */
export class RunResults implements vscode.Disposable {
  private readonly changed = new vscode.EventEmitter<void>();
  /** A run ended, with files or without them. */
  readonly onDidChange = this.changed.event;
  private outputFolder: string | undefined;
  private statements: readonly StatementResult[] = [];

  constructor(private readonly log: vscode.LogOutputChannel) {}

  /** Keeps the result of a run, and tells whether it names files that can be opened. */
  set({ outputFolder }: RunFolder, statements: readonly StatementResult[]): boolean {
    this.outputFolder = outputFolder;
    this.statements = statements.filter(({ output }) => output !== null);
    this.changed.fire();
    return this.statements.length > 0;
  }

  /** Opens a file of the last run. Shows the list when there are several, or columns with warnings. */
  async open(): Promise<void> {
    if (this.statements.length === 0) {
      void vscode.window.showInformationMessage(vscode.l10n.t('There are no saved results from a run in this window.'));
      return;
    }
    const items = await this.list();
    const found = new Set(items.map(({ file }) => file)).size;
    if (found < this.statements.length) {
      // Without the paths, which can hold the name of the user.
      this.log.warn(`Results: ${this.statements.length - found} files are missing or are not safe to open`);
    }
    if (items.length === 0) {
      void vscode.window.showErrorMessage(
        vscode.l10n.t('The files of the results no longer exist, or are outside the folder of the run.')
      );
      return;
    }
    const picked =
      items.length === 1
        ? items[0]
        : await vscode.window.showQuickPick(items, { title: vscode.l10n.t('Results of the last run') });
    if (picked !== undefined) {
      await this.openFile(picked.file);
    }
  }

  async openFile(file: string): Promise<void> {
    await vscode.commands.executeCommand('vscode.open', vscode.Uri.file(file));
  }

  /** The files that can be read, after checking their paths. */
  async files(): Promise<SavedResult[]> {
    const { outputFolder, statements } = this;
    const files: SavedResult[] = [];
    for (const statement of statements) {
      const { number, line, rows, truncated, output } = statement;
      if (outputFolder !== undefined && output !== null && (await isSavedOutput(outputFolder, output))) {
        const title = vscode.l10n.t('Statement {0} (line {1})', number, line ?? vscode.l10n.t('unknown'));
        files.push({ file: output, statement, title, rows: describeRows(rows, truncated) });
      }
    }
    return files;
  }

  /** The files that can be opened, each one followed by its columns with warnings. */
  async list(): Promise<ResultItem[]> {
    const items: ResultItem[] = [];
    for (const { file, statement, title, rows } of await this.files()) {
      items.push({ file, label: title, description: rows, detail: toLabel(path.basename(file)) });
      for (const { column, textNumber } of statement.warnings) {
        items.push({
          file,
          label: vscode.l10n.t('Column {0}', toLabel(column)),
          description: describeReason(textNumber)
        });
      }
    }
    return items;
  }

  dispose(): void {
    this.changed.dispose();
  }
}
