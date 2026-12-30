import { open } from 'node:fs/promises';
import { asArray, asBoolean, asInteger, asNumber, asObject, asText, orNull, ShapeError } from './jsonReader';

/** Layout of the summary file that this version of the extension reads. */
export const supportedSchemaVersion = 1;

export const statementStatuses = ['executed', 'failed', 'assertion-failed', 'stopped', 'not-run'] as const;
export type StatementStatus = (typeof statementStatuses)[number];

/**
 * A column of numbers that LUCK saved as text to keep its exact values. `textNumber` is the
 * reason: `too-many-digits`, `not-finite`, `not-convertible` or one of a later version.
 */
export interface ColumnWarning {
  readonly column: string;
  readonly textNumber: string;
}

/** A column of a saved file, as LUCK describes it. */
export interface SavedColumn {
  readonly name: string;
  readonly numeric: boolean;
}

/** Result of a statement. `line` counts from 1; `output` is a path that was not checked. */
export interface StatementResult {
  readonly number: number;
  readonly line: number | null;
  readonly status: StatementStatus;
  readonly seconds: number | null;
  readonly rows: number | null;
  /** Rows were left out of the saved file. Versions of LUCK without a limit never tell it. */
  readonly truncated: boolean;
  readonly error: string | null;
  readonly output: string | null;
  /** The separator of a CSV and its columns; null also in versions of LUCK that do not tell them. */
  readonly separator: string | null;
  readonly columns: readonly SavedColumn[] | null;
  readonly warnings: readonly ColumnWarning[];
}

export interface RunSummary {
  readonly exitCode: number;
  readonly statements: readonly StatementResult[];
}

export type SummaryReading =
  | { readonly state: 'valid'; readonly summary: RunSummary }
  | { readonly state: 'missing' | 'corrupt' | 'unsupported' };

const maxSummaryBytes = 32 * 1024 * 1024;

function readStatement(value: unknown): StatementResult {
  const data = asObject(value);
  const status = statementStatuses.find((known) => known === data['status']);
  if (status === undefined) {
    throw new ShapeError('unknown status');
  }
  return {
    number: asInteger(data['number'], 1),
    line: orNull(data['line'], (line) => asInteger(line, 1)),
    status,
    seconds: orNull(data['seconds'], (seconds) => asNumber(seconds, 0)),
    rows: orNull(data['rows'], (rows) => asInteger(rows, 0)),
    truncated: data['truncated'] === undefined ? false : asBoolean(data['truncated']),
    error: orNull(data['error'], asText),
    output: orNull(data['output'], asText),
    separator: orNull(data['separator'] ?? null, asText),
    columns: orNull(data['columns'] ?? null, (columns) =>
      asArray(columns).map((item) => {
        const column = asObject(item);
        return { name: asText(column['name']), numeric: asBoolean(column['numeric']) };
      })
    ),
    warnings: asArray(data['warnings']).map((item) => {
      const warning = asObject(item);
      return { column: asText(warning['column']), textNumber: asText(warning['textNumber']) };
    })
  };
}

/** Reads the text of a summary. Fields that are not known are ignored, as the contract asks. */
export function parseSummary(text: string): SummaryReading {
  try {
    const data = asObject(JSON.parse(text));
    if (asInteger(data['schemaVersion'], 0) !== supportedSchemaVersion) {
      return { state: 'unsupported' };
    }
    return {
      state: 'valid',
      summary: {
        exitCode: asInteger(data['exitCode'], 0),
        statements: asArray(data['statements']).map(readStatement)
      }
    };
  } catch (error) {
    if (error instanceof ShapeError || error instanceof SyntaxError) {
      return { state: 'corrupt' };
    }
    throw error;
  }
}

/** Reads the summary file of a run that already ended. */
export async function readSummary(file: string): Promise<SummaryReading> {
  let handle;
  try {
    handle = await open(file, 'r');
  } catch (error) {
    return { state: (error as NodeJS.ErrnoException).code === 'ENOENT' ? 'missing' : 'corrupt' };
  }
  try {
    const info = await handle.stat();
    if (!info.isFile() || info.size > maxSummaryBytes) {
      return { state: 'corrupt' };
    }
    return parseSummary(new TextDecoder('utf-8', { fatal: true }).decode(await handle.readFile()));
  } catch {
    return { state: 'corrupt' };
  } finally {
    await handle.close();
  }
}
