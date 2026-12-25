import { asArray, asBoolean, asInteger, asObject, asText, orNull, ShapeError } from './jsonReader';

/** Layout of the list of parameters that this version of the extension reads. */
export const supportedListVersion = 1;

/** A parameter of a SQL file, as LUCK finds it. */
export interface SqlParameter {
  /** The text as it is written in the file, and its key in a parameter file. */
  readonly key: string;
  readonly type: string | null;
  readonly defaultValue: string | null;
  /** The value that a run would use. */
  readonly value: string | null;
  /** `file`, `default`, null without a value, or one of a later version. */
  readonly origin: string | null;
  readonly missing: boolean;
  /** Why the value does not fit its type. */
  readonly problem: string | null;
}

function readParameter(item: unknown): SqlParameter {
  const data = asObject(item);
  return {
    key: asText(data['key']),
    type: orNull(data['type'], asText),
    defaultValue: orNull(data['default'], asText),
    value: orNull(data['value'], asText),
    origin: orNull(data['origin'], asText),
    missing: asBoolean(data['missing']),
    problem: orNull(data['problem'], asText)
  };
}

/** Reads the answer of LUCK, or returns undefined when it is not the agreed one. */
export function parseParameterList(text: string): SqlParameter[] | undefined {
  try {
    const data = asObject(JSON.parse(text));
    if (asInteger(data['schemaVersion'], 0) !== supportedListVersion) {
      return undefined;
    }
    return asArray(data['parameters']).map(readParameter);
  } catch (error) {
    if (error instanceof ShapeError || error instanceof SyntaxError) {
      return undefined;
    }
    throw error;
  }
}
