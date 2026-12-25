import * as vscode from 'vscode';
import { highestLimit } from '../cli/cliArguments';
import { fileKey } from '../cli/parameterFile';
import { userInteger, userNames, userText } from './userValue';

/** Section of the settings of the extension. */
export const settingsSection = 'luck';

const dataSourceKey = 'dataSource';

/** Path of the command line of LUCK in the settings of the user; empty when it is not set. */
export function readExecutablePath(): string {
  return userText(vscode.workspace.getConfiguration(settingsSection).inspect('executablePath'));
}

export async function saveExecutablePath(executable: string): Promise<void> {
  await vscode.workspace
    .getConfiguration(settingsSection)
    .update('executablePath', executable, vscode.ConfigurationTarget.Global);
}

/** Names of the environment variables that the user lets LUCK receive, for drivers that need them. */
export function readExtraVariables(): string[] {
  return userNames(vscode.workspace.getConfiguration(settingsSection).inspect('environmentVariables'));
}

/** The limit of the window of LUCK, before its user changes it. */
const defaultMaxRows = 10_000;

/** The most rows that each statement saves, or undefined when the user removed the limit with 0. */
export function readMaxRows(): number | undefined {
  const rows = userInteger(vscode.workspace.getConfiguration(settingsSection).inspect('maxRows'), {
    minimum: 0, maximum: highestLimit, fallback: defaultMaxRows
  });
  return rows === 0 ? undefined : rows;
}

/** The part of the storage of a workspace that the selection uses. */
export interface SelectionStore {
  get(key: string): unknown;
  /** `undefined` removes the value. */
  update(key: string, value: string | undefined): Thenable<void>;
}

/**
 * Parameter file that the user chose for each .sql file. Only its path is kept, in the private
 * storage of VS Code: a project cannot choose one.
 */
export class ParameterSelection implements vscode.Disposable {
  private readonly changed = new vscode.EventEmitter<void>();
  readonly onDidChange = this.changed.event;

  constructor(private readonly store: SelectionStore) {}

  get(sqlFile: string): string | undefined {
    const file = this.store.get(`parameterFile:${fileKey(sqlFile)}`);
    return typeof file === 'string' ? file : undefined;
  }

  async set(sqlFile: string, file: string | undefined): Promise<void> {
    await this.store.update(`parameterFile:${fileKey(sqlFile)}`, file);
    this.changed.fire();
  }

  dispose(): void {
    this.changed.dispose();
  }
}

/**
 * Data source of the workspace. It is kept in the private storage of VS Code and not in the
 * settings, so that its name does not end in a file that is shared with the project.
 */
export class DataSourceSelection implements vscode.Disposable {
  private readonly changed = new vscode.EventEmitter<void>();
  readonly onDidChange = this.changed.event;

  constructor(private readonly store: SelectionStore) {}

  get(): string | undefined {
    const name = this.store.get(dataSourceKey);
    return typeof name === 'string' ? name : undefined;
  }

  async set(name: string): Promise<void> {
    await this.store.update(dataSourceKey, name);
    this.changed.fire();
  }

  dispose(): void {
    this.changed.dispose();
  }
}
