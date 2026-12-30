import * as path from 'node:path';
import * as vscode from 'vscode';

/**
 * Returns the .sql file of a command, or explains that there is none. The button of an editor gives
 * its file, which is not always the active one: the log or another editor can have the focus.
 */
export function requireSqlDocument(target?: unknown): vscode.TextDocument | undefined {
  const document =
    target instanceof vscode.Uri
      ? vscode.workspace.textDocuments.find(({ uri }) => uri.toString() === target.toString())
      : vscode.window.activeTextEditor?.document;
  if (document?.uri.scheme === 'file' && path.extname(document.uri.fsPath).toLowerCase() === '.sql') {
    return document;
  }
  void vscode.window.showErrorMessage(vscode.l10n.t('Open a .sql file saved on the disk first.'));
  return undefined;
}
