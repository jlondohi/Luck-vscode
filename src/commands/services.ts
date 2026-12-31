import type * as vscode from 'vscode';
import type { CliRunner } from '../cli/cliRunner';
import type { DataSourceSelection, ParameterSelection } from '../configuration/extensionSettings';
import type { ParameterEdits } from '../configuration/parameterEdits';
import type { RunDiagnostics } from '../diagnostics/runDiagnostics';
import type { RunResults } from '../results/runResults';

/** What the commands share for the life of the extension. */
export interface CommandServices {
  readonly log: vscode.LogOutputChannel;
  readonly runner: CliRunner;
  readonly dataSource: DataSourceSelection;
  readonly parameters: ParameterSelection;
  readonly edits: ParameterEdits;
  readonly results: RunResults;
  readonly diagnostics: RunDiagnostics;
  /** Where the program of LUCK is looked for when the user has to choose it. */
  readonly searchFolders: () => readonly string[];
  /** Where a query is saved when the user does not choose another place. */
  readonly downloadsFolder: () => string;
  /** Opens a file with the program that the system has for it. False when it is not possible here. */
  readonly openWithSystem: (file: string) => Thenable<boolean>;
}
