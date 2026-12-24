import * as path from 'node:path';
import * as vscode from 'vscode';

/** Returns the active .sql file, or explains that there is none. */
export function requireSqlDocument(): vscode.TextDocument | undefined {
  const document = vscode.window.activeTextEditor?.document;
  if (document?.uri.scheme === 'file' && path.extname(document.uri.fsPath).toLowerCase() === '.sql') {
    return document;
  }
  void vscode.window.showErrorMessage(vscode.l10n.t('Open a .sql file saved on the disk first.'));
  return undefined;
}
