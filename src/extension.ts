import { homedir } from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { ProcessRunner } from './cli/cliRunner';
import { searchFolders } from './cli/findPrograms';
import { GuardedRunner } from './cli/guardedRunner';
import { registerCommands } from './commands/registerCommands';
import { DataSourceSelection, ParameterSelection, readExtraVariables } from './configuration/extensionSettings';
import { ParameterEdits } from './configuration/parameterEdits';
import { RunDiagnostics } from './diagnostics/runDiagnostics';
import { ResultsView } from './results/resultsView';
import { RunResults } from './results/runResults';

/**
 * Called by VS Code when a SQL file opens or a command of the extension is used. It only shows the
 * data source and registers the commands: no program starts here.
 */
export function activate(context: vscode.ExtensionContext): void {
  const log = vscode.window.createOutputChannel('LUCK', { log: true });
  const dataSource = new DataSourceSelection(context.workspaceState);
  const runner = new GuardedRunner(new ProcessRunner(readExtraVariables), () => vscode.workspace.isTrusted);
  const diagnostics = new RunDiagnostics();
  const results = new RunResults(log);
  const parameters = new ParameterSelection(context.workspaceState);
  const edits = new ParameterEdits();
  context.subscriptions.push(log, dataSource, parameters, edits, diagnostics, results, new ResultsView(results));
  registerCommands(context, {
    log,
    runner,
    dataSource,
    parameters,
    edits,
    results,
    diagnostics,
    searchFolders: () => searchFolders(process.env, process.platform, homedir()),
    downloadsFolder: () => path.join(homedir(), 'Downloads'),
    // With WSL, SSH or a container the file is not in the computer of the screen.
    openWithSystem: (file) =>
      vscode.env.remoteName === undefined ? vscode.env.openExternal(vscode.Uri.file(file)) : Promise.resolve(false)
  });
}
