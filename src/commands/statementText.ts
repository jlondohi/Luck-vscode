import * as path from 'node:path';
import * as vscode from 'vscode';
import { statementAt } from '../summary/statementList';
import { withDocumentText } from './documentText';
import type { LuckProgram } from './executableCommands';
import { toDetail } from './notificationText';
import type { CommandServices } from './services';
import type { StatementReviews } from './statementReviews';

/** The place of the cursor in the editor of a document, if it is visible. */
export function cursorOf(document: vscode.TextDocument): vscode.Position | undefined {
  return [vscode.window.activeTextEditor, ...vscode.window.visibleTextEditors].find((item) => item?.document === document)?.selection.active;
}

export interface StatementQuery {
  readonly program: LuckProgram;
  readonly document: vscode.TextDocument;
  readonly dataSource: string;
  readonly storageFolder: string;
}

/** The text of the statement of the cursor, as LUCK finds it. Without one, it is told to the user. */
export async function readStatementText(
  { program, document, dataSource, storageFolder }: StatementQuery, services: CommandServices, reviews: StatementReviews
): Promise<string | undefined> {
  const cursor = cursorOf(document);
  const { version } = document;
  const list = await withDocumentText(document, storageFolder, services, (file) => reviews.get(program, file, dataSource));
  // The places are the ones of the text that LUCK read.
  if (list === undefined || document.version !== version) {
    const name = toDetail(path.basename(document.uri.fsPath));
    void vscode.window.showErrorMessage(vscode.l10n.t('LUCK could not read the statements of {0}. Nothing was executed.', name));
    return undefined;
  }
  const statement = cursor && statementAt(list, { line: cursor.line + 1, column: cursor.character + 1 });
  if (statement === undefined) {
    void vscode.window.showInformationMessage(vscode.l10n.t('There is no statement where the cursor is.'));
    return undefined;
  }
  const { textStart, rangeEnd } = statement;
  // The last place of the cursor is before the separator.
  return document.getText(new vscode.Range(textStart.line - 1, textStart.column - 1, rangeEnd.line - 1, rangeEnd.column - 1)).trimEnd();
}
