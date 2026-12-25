import * as path from 'node:path';
import * as vscode from 'vscode';
import { isValidDataSource, listArguments } from '../cli/cliArguments';
import { decodeConsole, parseDataSources, type DataSource } from '../cli/cliOutput';
import { toLabel } from '../results/runResults';
import { requireExecutable } from './executableCommands';
import type { CommandServices } from './services';

const listTimeoutMs = 60_000;

/** Lists the data sources, or returns undefined when the list cannot be read. */
export async function listDataSources(
  executable: string,
  services: CommandServices
): Promise<DataSource[] | undefined> {
  try {
    const exit = await services.runner.start({
      executable,
      args: listArguments,
      cwd: path.dirname(executable),
      timeoutMs: listTimeoutMs
    }).finished;
    // Only the code: the names of the data sources stay out of the log.
    services.log.info(`Data source list: exit code ${exit.code ?? 'none'}`);
    return exit.code === 0 ? parseDataSources(decodeConsole(exit.stdout)) : undefined;
  } catch {
    services.log.error('Data source list: the program could not be started');
    return undefined;
  }
}

async function enterDataSource(current: string | undefined): Promise<string | undefined> {
  return vscode.window.showInputBox({
    title: vscode.l10n.t('Name of the data source'),
    prompt: vscode.l10n.t('Only the name of an ODBC data source: never a password or a connection string.'),
    value: current ?? '',
    validateInput: (value) =>
      isValidDataSource(value) ? undefined : vscode.l10n.t('Enter a name without ; { } or line breaks.')
  });
}

/** Asks for the data source of the workspace and returns its name. */
export async function selectDataSource(services: CommandServices): Promise<string | undefined> {
  const program = await requireExecutable(services);
  if (program === undefined) {
    return undefined;
  }
  const sources = await vscode.window.withProgress(
    { location: vscode.ProgressLocation.Window, title: vscode.l10n.t('LUCK: reading the data sources') },
    () => listDataSources(program.executable, services)
  );
  if (sources === undefined) {
    void vscode.window.showWarningMessage(vscode.l10n.t('The data sources could not be listed. Enter the name.'));
  }
  const current = services.dataSource.get();
  const items: (vscode.QuickPickItem & { name?: string })[] = (sources ?? [])
    .filter(({ name }) => isValidDataSource(name))
    .map(({ name, driver }) => ({
      name,
      label: toLabel(name),
      description: name === current ? `${driver} (${vscode.l10n.t('current')})` : driver
    }));
  let name: string | undefined;
  if (items.length > 0) {
    items.push({ label: vscode.l10n.t('Enter a name...'), alwaysShow: true });
    const picked = await vscode.window.showQuickPick(items, {
      title: vscode.l10n.t('Data source for this workspace'),
      matchOnDescription: true
    });
    if (picked === undefined) {
      return undefined;
    }
    name = picked.name;
  }
  name ??= await enterDataSource(current);
  if (name === undefined || !isValidDataSource(name)) {
    return undefined;
  }
  await services.dataSource.set(name);
  return name;
}

/** Shows the data source in the status bar while a .sql file is active. */
export function createDataSourceStatus(services: CommandServices): vscode.Disposable {
  const item = vscode.window.createStatusBarItem('luck.dataSource', vscode.StatusBarAlignment.Right, 100);
  item.name = vscode.l10n.t('LUCK data source');
  item.command = 'luck.selectDataSource';
  item.tooltip = vscode.l10n.t('Data source that LUCK uses in this workspace');
  const update = (): void => {
    const name = services.dataSource.get();
    item.text = `$(database) ${name === undefined ? vscode.l10n.t('Select data source') : toLabel(name)}`;
    item.accessibilityInformation = {
      label: name === undefined ? vscode.l10n.t('Select data source') : vscode.l10n.t('LUCK data source: {0}', name)
    };
    const file = vscode.window.activeTextEditor?.document.uri.path ?? '';
    if (vscode.workspace.isTrusted && file.toLowerCase().endsWith('.sql')) {
      item.show();
    } else {
      item.hide();
    }
  };
  update();
  return vscode.Disposable.from(
    item,
    services.dataSource.onDidChange(update),
    vscode.window.onDidChangeActiveTextEditor(update),
    vscode.workspace.onDidGrantWorkspaceTrust(update)
  );
}
