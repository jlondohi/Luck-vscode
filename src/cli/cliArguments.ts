import * as path from 'node:path';

/** Formats that the command line can save. */
export const savedFormats = ['csv', 'parquet', 'ndjson'] as const;
export type SavedFormat = (typeof savedFormats)[number];

/** Where a run saves its rows, and how. */
export interface OutputOptions {
  readonly folder: string;
  readonly format: SavedFormat;
  /** The most rows saved for each statement; without it, every row is saved. */
  readonly limit?: number | undefined;
}

/** The highest limit that the contract accepts. */
export const highestLimit = 2_147_483_646;

/** What the command line needs to run a file. Every path is absolute. */
export interface RunOptions {
  readonly sqlFile: string;
  readonly dataSource: string;
  readonly summaryFile: string;
  readonly parameterFile?: string | undefined;
  readonly output?: OutputOptions | undefined;
  /** The program reads a stop request from its standard input. */
  readonly stopOnInput?: boolean;
}

export const probeArguments: readonly string[] = ['--help'];
export const listArguments: readonly string[] = ['--list-dsn'];

/** Builds the arguments that ask for the parameters of a file: nothing is connected or executed. */
export function buildParameterArguments(sqlFile: string, parameterFile?: string): string[] {
  for (const file of [sqlFile, parameterFile]) {
    if (file !== undefined && !path.isAbsolute(file)) {
      throw new RangeError('Every path must be absolute');
    }
  }
  return ['--list-params', sqlFile, ...(parameterFile === undefined ? [] : ['--params-file', parameterFile])];
}

/**
 * Tells whether a name can be sent as a data source. The command line writes it in a
 * connection string, so the characters that would add attributes to it are refused.
 */
export function isValidDataSource(name: string): boolean {
  return name.trim() !== '' && !/[;{}\u0000-\u001f\u007f]/.test(name);
}

/** Builds the arguments of a run. Throws when a value does not meet the contract. */
export function buildRunArguments(options: RunOptions): string[] {
  const { sqlFile, dataSource, summaryFile, parameterFile, output, stopOnInput } = options;
  if (!isValidDataSource(dataSource)) {
    throw new RangeError('Invalid data source name');
  }
  if (path.extname(sqlFile).toLowerCase() !== '.sql') {
    throw new RangeError('Not a .sql file');
  }
  for (const file of [sqlFile, summaryFile, parameterFile, output?.folder]) {
    if (file !== undefined && !path.isAbsolute(file)) {
      throw new RangeError('Every path must be absolute');
    }
  }
  // "--dsn=" and not two arguments: a name can start with a hyphen.
  const args = ['--silent', '--path', sqlFile, `--dsn=${dataSource}`, '--summary', summaryFile];
  if (parameterFile !== undefined) {
    args.push('--params-file', parameterFile);
  }
  if (output !== undefined) {
    args.push('--output', output.folder, '--format', output.format);
    if (output.limit !== undefined) {
      if (!Number.isInteger(output.limit) || output.limit < 1 || output.limit > highestLimit) {
        throw new RangeError('Invalid limit of rows');
      }
      args.push('--limit', output.limit.toString());
    }
  }
  if (stopOnInput === true) {
    args.push('--stop-on-stdin');
  }
  return args;
}
