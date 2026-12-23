import type * as vscode from 'vscode';
import type { CliRunner } from '../cli/cliRunner';
import type { DataSourceSelection } from '../configuration/extensionSettings';

/** What the commands share for the life of the extension. */
export interface CommandServices {
  readonly log: vscode.LogOutputChannel;
  readonly runner: CliRunner;
  readonly dataSource: DataSourceSelection;
}
