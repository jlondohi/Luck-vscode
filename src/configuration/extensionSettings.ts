import * as vscode from 'vscode';
import { userNames, userText } from './userValue';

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

/** The part of the storage of a workspace that the selection uses. */
export interface SelectionStore {
  get(key: string): unknown;
  update(key: string, value: string): Thenable<void>;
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
