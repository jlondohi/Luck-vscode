import * as vscode from 'vscode';
import type { CommandServices } from '../../src/commands/services';
import { DataSourceSelection, type SelectionStore } from '../../src/configuration/extensionSettings';
import type { CliRunner } from '../../src/cli/cliRunner';

/** Storage in memory, in place of the one that VS Code gives to a workspace. */
class MemoryStore implements SelectionStore {
  private readonly values = new Map<string, string>();

  get(key: string): unknown {
    return this.values.get(key);
  }

  update(key: string, value: string): Thenable<void> {
    this.values.set(key, value);
    return Promise.resolve();
  }
}

export interface TestServices extends CommandServices {
  dispose(): void;
}

/** Services with a simulated command line; the caller disposes of them. */
export function createTestServices(runner: CliRunner): TestServices {
  const log = vscode.window.createOutputChannel('LUCK tests', { log: true });
  const dataSource = new DataSourceSelection(new MemoryStore());
  return {
    log,
    runner,
    dataSource,
    dispose: () => {
      log.dispose();
      dataSource.dispose();
    }
  };
}
