import * as vscode from 'vscode';
import { ProcessRunner } from './cli/cliRunner';
import { GuardedRunner } from './cli/guardedRunner';
import { registerCommands } from './commands/registerCommands';
import { DataSourceSelection, readExtraVariables } from './configuration/extensionSettings';

/** Called by VS Code the first time that a command of the extension is used. */
export function activate(context: vscode.ExtensionContext): void {
  const log = vscode.window.createOutputChannel('LUCK', { log: true });
  const dataSource = new DataSourceSelection(context.workspaceState);
  const runner = new GuardedRunner(new ProcessRunner(readExtraVariables), () => vscode.workspace.isTrusted);
  context.subscriptions.push(log, dataSource);
  registerCommands(context, { log, runner, dataSource });
}
