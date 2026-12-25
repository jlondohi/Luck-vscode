import * as path from 'node:path';
import * as vscode from 'vscode';
import { isSavedOutput, type RunFolder } from '../cli/runFolder';
import type { StatementResult } from '../summary/runSummary';

/** Makes a name fit for a list or the status bar, where "$(" would be drawn as an icon. */
export function toLabel(text: string): string {
  return text.replaceAll('$(', '$ (');
}

function describeReason(reason: string): string {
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

/** The rows that the last run of this window saved. */
export class RunResults {
  private outputFolder: string | undefined;
  private statements: readonly StatementResult[] = [];

  constructor(private readonly log: vscode.LogOutputChannel) {}

  /** Keeps the result of a run, and tells whether it names files that can be opened. */
  set({ outputFolder }: RunFolder, statements: readonly StatementResult[]): boolean {
    this.outputFolder = outputFolder;
    this.statements = statements.filter(({ output }) => output !== null);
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
      await vscode.commands.executeCommand('vscode.open', vscode.Uri.file(picked.file));
    }
  }

  /** The files that can be opened, each one followed by its columns with warnings. */
  async list(): Promise<ResultItem[]> {
    const items: ResultItem[] = [];
    for (const { number, line, rows, truncated, output, warnings } of this.statements) {
      if (this.outputFolder !== undefined && output !== null && (await isSavedOutput(this.outputFolder, output))) {
        items.push({
          file: output,
          label: vscode.l10n.t('Statement {0} (line {1})', number, line ?? vscode.l10n.t('unknown')),
          description: describeRows(rows, truncated),
          detail: toLabel(path.basename(output))
        });
        for (const { column, textNumber } of warnings) {
          items.push({
            file: output,
            label: vscode.l10n.t('Column {0}', toLabel(column)),
            description: describeReason(textNumber)
          });
        }
      }
    }
    return items;
  }
}
