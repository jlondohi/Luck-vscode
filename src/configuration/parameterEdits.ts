import * as vscode from 'vscode';
import { fileKey } from '../cli/parameterFile';

/**
 * Values that the user wrote in the view, for each .sql file. They are kept only in memory, until
 * the window closes or the user saves or discards them.
 */
export class ParameterEdits implements vscode.Disposable {
  private readonly files = new Map<string, Map<string, string>>();
  private readonly changed = new vscode.EventEmitter<void>();
  readonly onDidChange = this.changed.event;

  get(sqlFile: string): ReadonlyMap<string, string> {
    return this.files.get(fileKey(sqlFile)) ?? new Map<string, string>();
  }

  set(sqlFile: string, key: string, value: string): void {
    const values = this.files.get(fileKey(sqlFile)) ?? new Map<string, string>();
    values.set(key, value);
    this.files.set(fileKey(sqlFile), values);
    this.changed.fire();
  }

  clear(sqlFile: string): void {
    if (this.files.delete(fileKey(sqlFile))) {
      this.changed.fire();
    }
  }

  dispose(): void {
    this.changed.dispose();
  }
}
