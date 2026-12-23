import * as vscode from 'vscode';

/** What the commands share for the life of the extension. */
export interface CommandServices {
  readonly log: vscode.LogOutputChannel;
}

/** Registers every command of the extension; VS Code disposes of them with the context. */
export function registerCommands(context: vscode.ExtensionContext, services: CommandServices): void {
  context.subscriptions.push(
    vscode.commands.registerCommand('luck.showLog', () => {
      services.log.show();
    })
  );
}
