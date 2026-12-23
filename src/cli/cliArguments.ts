import * as path from 'node:path';

/** Formats that the command line can save. */
export const savedFormats = ['csv', 'parquet', 'ndjson'] as const;
export type SavedFormat = (typeof savedFormats)[number];

/** Where a run saves its rows, and how. */
export interface OutputOptions {
  readonly folder: string;
  readonly format: SavedFormat;
}

/** What the command line needs to run a file. Every path is absolute. */
export interface RunOptions {
  readonly sqlFile: string;
  readonly dataSource: string;
  readonly summaryFile: string;
  readonly parameterFile?: string | undefined;
  readonly output?: OutputOptions | undefined;
}

export const probeArguments: readonly string[] = ['--help'];
export const listArguments: readonly string[] = ['--list-dsn'];

/**
 * Tells whether a name can be sent as a data source. The command line writes it in a
 * connection string, so the characters that would add attributes to it are refused.
 */
export function isValidDataSource(name: string): boolean {
  // eslint-disable-next-line no-control-regex -- control characters are what is refused
  return name.trim() !== '' && !/[;{}\u0000-\u001f\u007f]/.test(name);
}

/** Builds the arguments of a run. Throws when a value does not meet the contract. */
export function buildRunArguments(options: RunOptions): string[] {
  const { sqlFile, dataSource, summaryFile, parameterFile, output } = options;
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
  }
  return args;
}
