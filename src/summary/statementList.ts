import { asArray, asBoolean, asInteger, asObject, asText, orNull, ShapeError } from './jsonReader';

/** Layout of the list of statements that this version of the extension reads. */
export const supportedStatementListVersion = 1;

/** A place of a file, as LUCK counts it: from 1, with columns in UTF-16 units. */
export interface FilePosition {
  readonly line: number;
  readonly column: number;
}

/** A statement of a file, with what the window of LUCK would ask before running it. */
export interface ListedStatement {
  readonly number: number;
  /** The places of the cursor that choose it; both are included. */
  readonly rangeStart: FilePosition;
  readonly rangeEnd: FilePosition;
  /** Where its text starts, after the blanks and the comments. */
  readonly textStart: FilePosition;
  /** Names of the rules that it does not follow; later versions can have others. */
  readonly findings: readonly string[];
  /** True for any statement that LUCK does not know to only read. */
  readonly changesData: boolean;
}

export interface StatementList {
  /** Hash of the file that was read: with it, another file is not run. */
  readonly sha256: string;
  readonly askFindings: boolean;
  readonly confirmChanges: boolean;
  /** The name of the data source for people, when an organization gave one. */
  readonly dataSourceName: string | null;
  readonly statements: readonly ListedStatement[];
}

function readPosition(value: unknown): FilePosition {
  const data = asObject(value);
  return { line: asInteger(data['line'], 1), column: asInteger(data['column'], 1) };
}

function readStatement(value: unknown): ListedStatement {
  const data = asObject(value);
  return {
    number: asInteger(data['number'], 1),
    rangeStart: readPosition(data['rangeStart']),
    rangeEnd: readPosition(data['rangeEnd']),
    textStart: readPosition(data['textStart']),
    findings: asArray(data['findings']).map((finding) => asText(asObject(finding)['rule'])),
    changesData: asBoolean(data['changesData'])
  };
}

/** Reads the answer of LUCK, or returns undefined when it is not the agreed one. */
export function parseStatementList(text: string): StatementList | undefined {
  try {
    const data = asObject(JSON.parse(text));
    if (asInteger(data['schemaVersion'], 0) !== supportedStatementListVersion) {
      return undefined;
    }
    const review = asObject(data['review']);
    const sha256 = asText(data['sha256']);
    if (!/^[0-9a-f]{64}$/i.test(sha256)) {
      return undefined;
    }
    return {
      sha256,
      askFindings: asBoolean(review['askFindings']),
      confirmChanges: asBoolean(review['confirmChanges']),
      dataSourceName: orNull(review['dataSourceName'], asText),
      statements: asArray(data['statements']).map(readStatement)
    };
  } catch (error) {
    if (error instanceof ShapeError || error instanceof SyntaxError) {
      return undefined;
    }
    throw error;
  }
}

function isBefore(first: FilePosition, second: FilePosition): boolean {
  return first.line < second.line || (first.line === second.line && first.column < second.column);
}

/** The statement that the window would run with the cursor in this place, if any. */
export function statementAt(list: StatementList, position: FilePosition): ListedStatement | undefined {
  return list.statements.find(
    ({ rangeStart, rangeEnd }) => !isBefore(position, rangeStart) && !isBefore(rangeEnd, position)
  );
}
