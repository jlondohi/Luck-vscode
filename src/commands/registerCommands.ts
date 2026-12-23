import * as vscode from 'vscode';
import { createDataSourceStatus, selectDataSource } from './dataSourceCommands';
import { selectExecutable } from './executableCommands';
import type { CommandServices } from './services';

/** Registers every command of the extension; VS Code disposes of them with the context. */
export function registerCommands(context: vscode.ExtensionContext, services: CommandServices): void {
  context.subscriptions.push(
    vscode.commands.registerCommand('luck.showLog', () => {
      services.log.show();
    }),
    vscode.commands.registerCommand('luck.selectExecutable', () => selectExecutable(services)),
    vscode.commands.registerCommand('luck.selectDataSource', () => selectDataSource(services)),
    createDataSourceStatus(services)
  );
}
