import * as vscode from 'vscode';
import { registerCommands } from './commands/registerCommands';

/** Called by VS Code the first time that a command of the extension is used. */
export function activate(context: vscode.ExtensionContext): void {
  const log = vscode.window.createOutputChannel('LUCK', { log: true });
  context.subscriptions.push(log);
  registerCommands(context, { log });
}
