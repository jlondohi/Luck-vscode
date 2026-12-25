import * as path from 'node:path';
import * as vscode from 'vscode';
import { companionOf, fileKey, isParameterFile } from '../cli/parameterFile';
import { toLabel } from '../results/runResults';
import { ensureTrusted } from './executableCommands';
import type { CommandServices } from './services';
import { requireSqlDocument } from './sqlDocument';

interface ParameterItem extends vscode.QuickPickItem {
  readonly action: 'use' | 'browse' | 'remove';
  readonly file?: string;
}

async function browse(folder: string): Promise<string | undefined> {
  const [selected] =
    (await vscode.window.showOpenDialog({
      title: vscode.l10n.t('Select the parameter file'),
      defaultUri: vscode.Uri.file(folder),
      canSelectMany: false,
      filters: { 'LUCK (.sqlp)': ['sqlp'] }
    })) ?? [];
  return selected?.fsPath;
}

/** Asks for the parameter file of the active .sql file. It is never chosen without asking. */
export async function selectParameterFile({ parameters, edits, log }: CommandServices): Promise<void> {
  if (!ensureTrusted()) {
    return;
  }
  const sqlFile = requireSqlDocument()?.uri.fsPath;
  if (sqlFile === undefined) {
    return;
  }
  const current = parameters.get(sqlFile);
  const items: ParameterItem[] = [];
  const companion = companionOf(sqlFile);
  if ((current === undefined || fileKey(current) !== fileKey(companion)) && (await isParameterFile(companion))) {
    items.push({
      action: 'use', file: companion, label: toLabel(path.basename(companion)),
      description: vscode.l10n.t('in the same folder')
    });
  }
  if (current !== undefined) {
    items.push({
      action: 'remove', label: vscode.l10n.t('Run without a parameter file'),
      description: vscode.l10n.t('now: {0}', toLabel(path.basename(current)))
    });
  }
  let picked: ParameterItem | undefined = { action: 'browse', label: vscode.l10n.t('Choose a file...') };
  if (items.length > 0) {
    picked = await vscode.window.showQuickPick([...items, picked], {
      title: vscode.l10n.t('Parameters of {0}', path.basename(sqlFile))
    });
  }
  if (picked === undefined) {
    return;
  }
  if (picked.action === 'remove') {
    await parameters.set(sqlFile, undefined);
    log.info('Parameter file: removed');
    return;
  }
  const file = picked.file ?? (await browse(path.dirname(sqlFile)));
  if (file === undefined) {
    return;
  }
  if (!(await isParameterFile(file))) {
    void vscode.window.showErrorMessage(vscode.l10n.t('Select an existing .sqlp file.'));
    return;
  }
  // The values of the file replace the ones written in the view.
  edits.clear(sqlFile);
  await parameters.set(sqlFile, file);
  // Neither the name nor the content: they can hold private data.
  log.info('Parameter file: selected');
}
