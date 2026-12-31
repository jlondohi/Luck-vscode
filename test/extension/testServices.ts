import * as path from 'node:path';
import * as vscode from 'vscode';
import type { CommandServices } from '../../src/commands/services';
import { DataSourceSelection, ParameterSelection, type SelectionStore } from '../../src/configuration/extensionSettings';
import { ParameterEdits } from '../../src/configuration/parameterEdits';
import { RunDiagnostics } from '../../src/diagnostics/runDiagnostics';
import { RunResults } from '../../src/results/runResults';
import type { CliRunner } from '../../src/cli/cliRunner';

/** Storage in memory, in place of the one that VS Code gives to a workspace. */
class MemoryStore implements SelectionStore {
  private readonly values = new Map<string, string>();

  get(key: string): unknown {
    return this.values.get(key);
  }

  update(key: string, value: string | undefined): Thenable<void> {
    if (value === undefined) {
      this.values.delete(key);
    } else {
      this.values.set(key, value);
    }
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
  const diagnostics = new RunDiagnostics();
  const results = new RunResults(log);
  const parameters = new ParameterSelection(new MemoryStore());
  const edits = new ParameterEdits();
  return {
    log,
    runner,
    dataSource,
    parameters,
    edits,
    results,
    diagnostics,
    // Nothing of the computer that runs the tests is offered.
    searchFolders: () => [],
    downloadsFolder: () => path.join(__dirname, 'no-such-folder'),
    openWithSystem: () => Promise.reject(new Error('No program opens in the tests')),
    dispose: () => {
      log.dispose();
      dataSource.dispose();
      diagnostics.dispose();
      results.dispose();
      parameters.dispose();
      edits.dispose();
    }
  };
}
