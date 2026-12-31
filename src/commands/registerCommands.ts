import * as vscode from 'vscode';
import { resultsViewId } from '../results/resultsView';
import { createDataSourceStatus, selectDataSource } from './dataSourceCommands';
import { selectExecutable } from './executableCommands';
import { openInLuck, openQueryInLuck } from './openInLuck';
import { selectParameterFile } from './parameterCommands';
import { ParametersView } from './parametersView';
import { FileRunner } from './runCommands';
import type { CommandServices } from './services';
import { insertTemplate } from './snippetCommands';

/** Registers every command of the extension; VS Code disposes of them with the context. */
export function registerCommands(context: vscode.ExtensionContext, services: CommandServices): void {
  const storageFolder = (context.storageUri ?? context.globalStorageUri).fsPath;
  const parametersView = new ParametersView(services, storageFolder, vscode.Uri.joinPath(context.extensionUri, 'media'));
  const fileRunner = new FileRunner(services, storageFolder, (document, key) => parametersView.ask(document, key));
  fileRunner.reviews.watch();
  context.subscriptions.push(
    fileRunner,
    parametersView,
    vscode.commands.registerCommand('luck.runFile', (target: unknown) => fileRunner.runActiveFile(target)),
    vscode.commands.registerCommand('luck.runStatement', (target: unknown) => fileRunner.runStatement(target)),
    vscode.commands.registerCommand('luck.saveQuery', (target: unknown) => fileRunner.saveStatement(target, false)),
    vscode.commands.registerCommand('luck.saveQueryAs', (target: unknown) => fileRunner.saveStatement(target, true)),
    vscode.commands.registerCommand('luck.openInLuck', (target: unknown) => openInLuck(services, target)),
    vscode.commands.registerCommand('luck.openQueryInLuck', (target: unknown) =>
      openQueryInLuck(services, storageFolder, fileRunner.reviews, target)
    ),
    vscode.commands.registerCommand('luck.insertTemplate', (target: unknown) => insertTemplate(services, target)),
    vscode.commands.registerCommand('luck.runAssistant', (target: unknown) => fileRunner.runAssistant(target)),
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
