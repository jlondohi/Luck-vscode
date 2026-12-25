import * as vscode from 'vscode';
import type { StatementResult } from '../summary/runSummary';

const maxMessageLength = 2000;

/**
 * Marks in the editor the statement that stopped a run. The mark is removed when the text
 * changes or the document closes, because its line would no longer be reliable.
 */
export class RunDiagnostics implements vscode.Disposable {
  private readonly collection = vscode.languages.createDiagnosticCollection('luck');
  private readonly listeners = vscode.Disposable.from(
    vscode.workspace.onDidChangeTextDocument(({ document, contentChanges }) => {
      // Saving also raises the event, without changes.
      if (contentChanges.length > 0) {
        this.clear(document.uri);
      }
    }),
    vscode.workspace.onDidCloseTextDocument(({ uri }) => {
      this.clear(uri);
    })
  );

  clear(uri: vscode.Uri): void {
    this.collection.delete(uri);
  }

  /**
   * `version` is the one that ran, or undefined when the editor had other text. A different one
   * means that the text changed during the run.
   */
  show(document: vscode.TextDocument, version: number | undefined, statements: readonly StatementResult[]): void {
    if (document.isClosed || document.version !== version) {
      return;
    }
    const diagnostics: vscode.Diagnostic[] = [];
    for (const { status, line, error } of statements) {
      // The line comes from the summary: it is checked before it is used.
      if ((status !== 'failed' && status !== 'assertion-failed') || line === null || line > document.lineCount) {
        continue;
      }
      const { range, firstNonWhitespaceCharacterIndex } = document.lineAt(line - 1);
      const reason = error?.trim().slice(0, maxMessageLength) ?? '';
      const fallback =
        status === 'failed'
          ? vscode.l10n.t('The statement failed.')
          : vscode.l10n.t('The assertion of the statement was not met.');
      const diagnostic = new vscode.Diagnostic(
        range.with(range.start.with(undefined, firstNonWhitespaceCharacterIndex)),
        reason === '' ? fallback : reason
      );
      diagnostic.source = 'LUCK';
      diagnostics.push(diagnostic);
    }
    this.collection.set(document.uri, diagnostics);
  }

  dispose(): void {
    this.listeners.dispose();
    this.collection.dispose();
  }
}
