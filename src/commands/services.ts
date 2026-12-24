import type * as vscode from 'vscode';
import type { CliRunner } from '../cli/cliRunner';
import type { DataSourceSelection, ParameterSelection } from '../configuration/extensionSettings';
import type { RunDiagnostics } from '../diagnostics/runDiagnostics';
import type { RunResults } from '../results/runResults';

/** What the commands share for the life of the extension. */
export interface CommandServices {
  readonly log: vscode.LogOutputChannel;
  readonly runner: CliRunner;
  readonly dataSource: DataSourceSelection;
  readonly parameters: ParameterSelection;
  readonly results: RunResults;
  readonly diagnostics: RunDiagnostics;
}
