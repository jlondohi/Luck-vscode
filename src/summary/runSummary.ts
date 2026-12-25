import { open } from 'node:fs/promises';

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

class SummaryError extends Error {}

function asObject(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new SummaryError('object expected');
  }
  return value as Record<string, unknown>;
}

function asArray(value: unknown): unknown[] {
  if (!Array.isArray(value)) {
    throw new SummaryError('array expected');
  }
  return value;
}

function asText(value: unknown): string {
  if (typeof value !== 'string') {
    throw new SummaryError('text expected');
  }
  return value;
}

function asBoolean(value: unknown): boolean {
  if (typeof value !== 'boolean') {
    throw new SummaryError('boolean expected');
  }
  return value;
}

function asNumber(value: unknown, minimum: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < minimum) {
    throw new SummaryError('number expected');
  }
  return value;
}

function asInteger(value: unknown, minimum: number): number {
  const number = asNumber(value, minimum);
  if (!Number.isSafeInteger(number)) {
    throw new SummaryError('integer expected');
  }
  return number;
}

function orNull<T>(value: unknown, read: (value: unknown) => T): T | null {
  return value === null ? null : read(value);
}

function readStatement(value: unknown): StatementResult {
  const data = asObject(value);
  const status = statementStatuses.find((known) => known === data['status']);
  if (status === undefined) {
    throw new SummaryError('unknown status');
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
    if (error instanceof SummaryError || error instanceof SyntaxError) {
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
