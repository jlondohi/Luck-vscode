import * as path from 'node:path';
import * as vscode from 'vscode';
import type { WindowStart } from '../cli/cliRunner';
import { findWindowProgram } from '../cli/executable';
import { ensureTrusted, requireExecutable, workspaceFolders } from './executableCommands';
import { toDetail } from './notificationText';
import type { CommandServices } from './services';
import { requireSqlDocument } from './sqlDocument';

/** A LUCK that does not end in this time is showing its window. */
const windowWaitMs = 10_000;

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
 * Opens a .sql file in the window of LUCK, which runs nothing. That window belongs to the user: it stays
 * when VS Code closes. Returns whether LUCK received the file.
 */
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
  let start: WindowStart;
  try {
    const executable = await findWindowProgram(program.executable, workspaceFolders());
    start = await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Window, title: vscode.l10n.t('LUCK: opening {0}', name) },
      () => services.runner.open({ executable, args: [document.uri.fsPath], cwd: path.dirname(executable), waitMs: windowWaitMs })
    );
  } catch {
    // The error is not logged: its text can hold the paths.
    services.log.error('Open: the program could not be started');
    void vscode.window.showErrorMessage(vscode.l10n.t('LUCK could not be started, so {0} was not opened.', name));
    return false;
  }
  if (start.isOpen) {
    services.log.info('Open: window open');
    return true;
  }
  services.log.info(`Open: exit code ${start.code ?? 'none'}`);
  if (start.code === 0) {
    // The window that was already open received the file.
    return true;
  }
  void vscode.window.showErrorMessage(
    vscode.l10n.t('LUCK ended without opening {0} (exit code {1}).', name, start.code ?? vscode.l10n.t('unknown'))
  );
  return false;
}
