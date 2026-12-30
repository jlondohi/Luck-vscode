import * as vscode from 'vscode';
import { resultsViewId } from '../results/resultsView';
import { createDataSourceStatus, selectDataSource } from './dataSourceCommands';
import { selectExecutable } from './executableCommands';
import { selectParameterFile } from './parameterCommands';
import { ParametersView } from './parametersView';
import { FileRunner } from './runCommands';
import type { CommandServices } from './services';

/** Registers every command of the extension; VS Code disposes of them with the context. */
export function registerCommands(context: vscode.ExtensionContext, services: CommandServices): void {
  const storageFolder = (context.storageUri ?? context.globalStorageUri).fsPath;
  const fileRunner = new FileRunner(services, storageFolder);
  context.subscriptions.push(
    fileRunner,
    new ParametersView(services, storageFolder),
    vscode.commands.registerCommand('luck.runFile', (target: unknown) => fileRunner.runActiveFile(target)),
    vscode.commands.registerCommand('luck.runStatement', (target: unknown) => fileRunner.runStatement(target)),
    vscode.commands.registerCommand('luck.saveQuery', (target: unknown) => fileRunner.saveStatement(target, false)),
    vscode.commands.registerCommand('luck.saveQueryAs', (target: unknown) => fileRunner.saveStatement(target, true)),
    vscode.commands.registerCommand('luck.openResults', () => vscode.commands.executeCommand(`${resultsViewId}.focus`)),
    vscode.commands.registerCommand('luck.showLog', () => {
      services.log.show();
    }),
    vscode.commands.registerCommand('luck.selectExecutable', () => selectExecutable(services)),
    vscode.commands.registerCommand('luck.selectDataSource', () => selectDataSource(services)),
    vscode.commands.registerCommand('luck.selectParameterFile', () => selectParameterFile(services)),
    createDataSourceStatus(services)
  );
}
