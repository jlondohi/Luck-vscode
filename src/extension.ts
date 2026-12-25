import * as vscode from 'vscode';
import { ProcessRunner } from './cli/cliRunner';
import { GuardedRunner } from './cli/guardedRunner';
import { registerCommands } from './commands/registerCommands';
import { DataSourceSelection, ParameterSelection, readExtraVariables } from './configuration/extensionSettings';
import { RunDiagnostics } from './diagnostics/runDiagnostics';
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
  context.subscriptions.push(log, dataSource, diagnostics);
  registerCommands(context, {
    log,
    runner,
    dataSource,
    parameters: new ParameterSelection(context.workspaceState),
    results: new RunResults(log),
    diagnostics
  });
}
