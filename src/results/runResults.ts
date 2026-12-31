import * as vscode from 'vscode';
import { isSavedOutput, type RunFolder } from '../cli/runFolder';
import type { StatementResult } from '../summary/runSummary';
import { readCsv, type CsvTable } from './csvReader';

/** What all the tables of a run can take in memory, as text of their files. */
const maxRunBytes = 128 * 1024 * 1024;

/** Makes a name fit for a list or the status bar, where "$(" would be drawn as an icon. */
export function toLabel(text: string): string {
  return text.replaceAll('$(', '$ (');
}

/** Why LUCK gave a column of numbers as text. */
export function describeReason(reason: string): string {
  switch (reason) {
    case 'too-many-digits':
      return vscode.l10n.t('kept as text: numbers with too many digits');
    case 'not-finite':
      return vscode.l10n.t('kept as text: values that are not finite numbers');
    case 'not-convertible':
      return vscode.l10n.t('kept as text: numbers that could not be converted');
    default:
      return vscode.l10n.t('kept as text');
  }
}

/** The rows of a statement, in memory. */
export interface ShownResult {
  readonly statement: StatementResult;
  readonly title: string;
  /** Undefined when the rows could not be read or do not fit in memory. */
  readonly table: CsvTable | undefined;
  /** There are more rows than the ones of the table. */
  readonly isPartial: boolean;
}

/** The rows of the last run of this window. They live only in memory: no file is kept. */
export class RunResults implements vscode.Disposable {
  private readonly changed = new vscode.EventEmitter<void>();
  /** A run ended, with rows or without them. */
  readonly onDidChange = this.changed.event;
  /** Undefined until the first run. */
  shown: readonly ShownResult[] | undefined;

  constructor(private readonly log: vscode.LogOutputChannel) {}

  /** Reads the rows of a run. Its files are not needed after this. A name takes the place of the one of its only statement. */
  async load({ outputFolder }: RunFolder, statements: readonly StatementResult[], limit: number, name?: string): Promise<void> {
    const shown: ShownResult[] = [];
    let bytes = maxRunBytes;
    for (const statement of statements) {
      const { number, line, output, separator, truncated } = statement;
      if (output === null) {
        continue;
      }
      let table: CsvTable | undefined;
      if (await isSavedOutput(outputFolder, output, 'csv')) {
        try {
          table = await readCsv(output, { separator, limit, maxBytes: bytes });
          bytes -= table.bytes;
        } catch {
          // Without the error, whose text has the path.
          this.log.warn('Results: the rows of a statement could not be read');
        }
      } else {
        this.log.warn('Results: a file is missing or is not safe to open');
      }
      const title = name !== undefined && statements.length === 1
        ? name
        : vscode.l10n.t('Statement {0} (line {1})', number, line ?? vscode.l10n.t('unknown'));
      shown.push({ statement, title, table, isPartial: truncated || table?.hasMore === true });
    }
    this.shown = shown;
    this.changed.fire();
  }

  dispose(): void {
    this.changed.dispose();
  }
}
