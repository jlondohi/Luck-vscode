import * as path from 'node:path';
import * as vscode from 'vscode';
import { isSavedOutput, type RunFolder } from '../cli/runFolder';
import type { StatementResult } from '../summary/runSummary';

interface ResultItem extends vscode.QuickPickItem {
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

  /** Opens a file of the last run; asks which one when there are several. */
  async open(): Promise<void> {
    if (this.statements.length === 0) {
      void vscode.window.showInformationMessage(vscode.l10n.t('There are no saved results from a run in this window.'));
      return;
    }
    const items = await this.findFiles();
    if (items.length < this.statements.length) {
      // Without the paths, which can hold the name of the user.
      this.log.warn(`Results: ${this.statements.length - items.length} files are missing or are not safe to open`);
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

  private async findFiles(): Promise<ResultItem[]> {
    const items: ResultItem[] = [];
    for (const { number, line, rows, output } of this.statements) {
      if (this.outputFolder !== undefined && output !== null && (await isSavedOutput(this.outputFolder, output))) {
        items.push({
          file: output,
          label: vscode.l10n.t('Statement {0} (line {1})', number, line ?? vscode.l10n.t('unknown')),
          description: rows === null ? '' : vscode.l10n.t('Rows: {0}', rows),
          detail: path.basename(output)
        });
      }
    }
    return items;
  }
}
