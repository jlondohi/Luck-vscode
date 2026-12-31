import * as path from 'node:path';
import * as vscode from 'vscode';
import { isValidDataSource, maxNewTabBytes, newTabArguments } from '../cli/cliArguments';
import type { WindowInvocation, WindowStart } from '../cli/cliRunner';
import { findWindowProgram } from '../cli/executable';
import { selectDataSource } from './dataSourceCommands';
import { ensureTrusted, requireExecutable, workspaceFolders, type LuckProgram } from './executableCommands';
import { toDetail } from './notificationText';
import type { CommandServices } from './services';
import { requireSqlDocument } from './sqlDocument';
import type { StatementReviews } from './statementReviews';
import { readStatementText } from './statementText';

/** A LUCK that does not end in this time is showing its window. */
const windowWaitMs = 10_000;
/** The LUCK that is open is an earlier version, which cannot receive a text. */
const earlierWindowCode = 1;

/** LUCK reads the file of the disk. Returns false when it does not have the text of the screen. */
async function saveChanges(document: vscode.TextDocument, name: string): Promise<boolean> {
  if (!document.isDirty) {
    return true;
  }
  const save = vscode.l10n.t('Save and Open');
  const answer = await vscode.window.showWarningMessage(
    vscode.l10n.t('{0} has changes that are not saved. LUCK reads the file on the disk.', name), { modal: true }, save
  );
  if (answer !== save) {
    return false;
  }
  if (!(await document.save())) {
    void vscode.window.showErrorMessage(vscode.l10n.t('The file could not be saved, so it was not opened in LUCK.'));
    return false;
  }
  return true;
}

/**
 * Starts the window of LUCK, which belongs to the user from then on: it stays when VS Code closes. Returns how
 * it answered, or undefined when it could not be started.
 */
async function startWindow(
  { executable }: LuckProgram, services: CommandServices, name: string, invocation: Pick<WindowInvocation, 'args' | 'input'>
): Promise<WindowStart | undefined> {
  let start: WindowStart;
  try {
    const window = await findWindowProgram(executable, workspaceFolders());
    start = await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Window, title: vscode.l10n.t('LUCK: opening {0}', name) },
      () => services.runner.open({ ...invocation, executable: window, cwd: path.dirname(window), waitMs: windowWaitMs })
    );
  } catch {
    // The error is not logged: its text can hold the paths.
    services.log.error('Open: the program could not be started');
    void vscode.window.showErrorMessage(vscode.l10n.t('LUCK could not be started, so {0} was not opened.', name));
    return undefined;
  }
  services.log.info(`Open: ${start.isOpen ? 'window open' : `exit code ${start.code ?? 'none'}`}`);
  return start;
}

/** Tells whether LUCK received it. Code 0 is the answer of a window that was already open. */
function isReceived(start: WindowStart, name: string): boolean {
  if (start.isOpen || start.code === 0) {
    return true;
  }
  void vscode.window.showErrorMessage(
    vscode.l10n.t('LUCK ended without opening {0} (exit code {1}).', name, start.code ?? vscode.l10n.t('unknown'))
  );
  return false;
}

/** Opens a .sql file in the window of LUCK, which runs nothing. Returns whether LUCK received it. */
export async function openInLuck(services: CommandServices, target?: unknown): Promise<boolean> {
  if (!ensureTrusted()) {
    return false;
  }
  const document = requireSqlDocument(target);
  if (document === undefined) {
    return false;
  }
  const program = await requireExecutable(services);
  if (program === undefined) {
    return false;
  }
  if (!program.canOpenFiles) {
    void vscode.window.showWarningMessage(vscode.l10n.t('To open files in LUCK from here, update LUCK to version 1.4.0 or later.'));
    return false;
  }
  const name = toDetail(path.basename(document.uri.fsPath));
  if (!(await saveChanges(document, name))) {
    return false;
  }
  const start = await startWindow(program, services, name, { args: [document.uri.fsPath] });
  return start !== undefined && isReceived(start, name);
}

/**
 * Opens the statement of the cursor in a new tab of the window of LUCK, which runs nothing. LUCK receives
 * the text of the screen: no file is saved. Returns whether LUCK received it.
 */
export async function openQueryInLuck(
  services: CommandServices, storageFolder: string, reviews: StatementReviews, target?: unknown
): Promise<boolean> {
  if (!ensureTrusted()) {
    return false;
  }
  const document = requireSqlDocument(target);
  if (document === undefined) {
    return false;
  }
  const program = await requireExecutable(services);
  if (program === undefined) {
    return false;
  }
  if (!program.canOpenText || !program.canChooseStatements) {
    void vscode.window.showWarningMessage(vscode.l10n.t('To open a query in LUCK from here, update LUCK to version 1.4.0 or later.'));
    return false;
  }
  // LUCK only asks for its name, to list the statements: nothing is connected.
  const stored = services.dataSource.get();
  const dataSource = stored !== undefined && isValidDataSource(stored) ? stored : await selectDataSource(services);
  if (dataSource === undefined) {
    return false;
  }
  const name = vscode.l10n.t('the query of {0}', toDetail(path.basename(document.uri.fsPath)));
  let text: string | undefined;
  try {
    text = await readStatementText({ program, document, dataSource, storageFolder }, services, reviews);
  } catch {
    services.log.error('Open: the text could not be prepared');
    void vscode.window.showErrorMessage(vscode.l10n.t('LUCK could not be started, so {0} was not opened.', name));
  }
  if (text === undefined) {
    return false;
  }
  if (Buffer.byteLength(text, 'utf8') > maxNewTabBytes) {
    void vscode.window.showWarningMessage(vscode.l10n.t('The query is too long for a new tab. Open the whole file in LUCK.'));
    return false;
  }
  const start = await startWindow(program, services, name, { args: newTabArguments, input: text });
  if (start?.isOpen === false && start.code === earlierWindowCode) {
    void vscode.window.showWarningMessage(
      vscode.l10n.t('The LUCK that is open is an earlier version and cannot receive the query. Close it and try again.')
    );
    return false;
  }
  return start !== undefined && isReceived(start, name);
}
