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
  /** Writes a ' before the texts that a spreadsheet would run as a formula. Only for CSV. */
  readonly protectFormulas?: boolean;
}

/** The highest limit that the contract accepts. */
export const highestLimit = 2_147_483_646;

/** Which statements of a file run, and the hash of the file where they were read. */
export interface StatementChoice {
  readonly sha256: string;
  /** Without them, the whole file. */
  readonly numbers?: readonly number[] | undefined;
}

function choiceArguments({ sha256, numbers }: StatementChoice): string[] {
  if (!/^[0-9a-f]{64}$/i.test(sha256)) {
    throw new RangeError('Invalid hash');
  }
  if (numbers === undefined) {
    return ['--expect-sha256', sha256];
  }
  if (numbers.length === 0 || new Set(numbers).size !== numbers.length || !numbers.every((number) => Number.isSafeInteger(number) && number > 0)) {
    throw new RangeError('Invalid numbers of statements');
  }
  return ['--expect-sha256', sha256, '--statements', numbers.join(',')];
}

/** What the command line needs to run a file. Every path is absolute. */
export interface RunOptions {
  readonly sqlFile: string;
  readonly dataSource: string;
  readonly summaryFile: string;
  readonly parameterFile?: string | undefined;
  readonly output?: OutputOptions | undefined;
  /** The program reads a stop request from its standard input. */
  readonly stopOnInput?: boolean;
  readonly choice?: StatementChoice | undefined;
}

export const probeArguments: readonly string[] = ['--help'];
export const versionArguments: readonly string[] = ['--version'];
export const snippetArguments: readonly string[] = ['--list-snippets'];
export const newTabArguments: readonly string[] = ['--new-tab-from-stdin'];
/** The longest text that a new tab accepts, in bytes of UTF-8. */
export const maxNewTabBytes = 1_048_576;
export const listArguments: readonly string[] = ['--list-dsn'];

/** Builds the arguments that ask for the parameters of a file: nothing is connected or executed. */
export function buildParameterArguments(sqlFile: string, parameterFile?: string, choice?: StatementChoice): string[] {
  for (const file of [sqlFile, parameterFile]) {
    if (file !== undefined && !path.isAbsolute(file)) {
      throw new RangeError('Every path must be absolute');
    }
  }
  return [
    '--list-params', sqlFile,
    ...(parameterFile === undefined ? [] : ['--params-file', parameterFile]),
    ...(choice === undefined ? [] : choiceArguments(choice))
  ];
}

/** Builds the arguments that ask for the statements of a file. The data source is only a name here. */
export function buildStatementArguments(sqlFile: string, dataSource: string): string[] {
  if (!path.isAbsolute(sqlFile)) {
    throw new RangeError('Every path must be absolute');
  }
  if (!isValidDataSource(dataSource)) {
    throw new RangeError('Invalid data source name');
  }
  return ['--list-statements', sqlFile, `--dsn=${dataSource}`];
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
  const { sqlFile, dataSource, summaryFile, parameterFile, output, stopOnInput, choice } = options;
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
    if (output.protectFormulas === true) {
      if (output.format !== 'csv') {
        throw new RangeError('Only a CSV can protect its formulas');
      }
      args.push('--protect-formulas');
    }
  }
  if (stopOnInput === true) {
    args.push('--stop-on-stdin');
  }
  if (choice !== undefined) {
    args.push(...choiceArguments(choice));
  }
  return args;
}
