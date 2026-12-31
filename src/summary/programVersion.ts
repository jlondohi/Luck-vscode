import { asInteger, asObject, asText, ShapeError } from './jsonReader';

/** Layout of the answer that this version of the extension reads. */
const supportedVersionLayout = 1;

/** The versions that a program tells about itself. */
export interface ProgramVersion {
  /** The one of LUCK, to name it to the user. */
  readonly luck: string;
  /** The one of the contract of its command line: major, minor and patch. */
  readonly contract: readonly [number, number, number];
}

/** Reads the answer of LUCK, or returns undefined when it is not the agreed one. */
export function parseProgramVersion(text: string): ProgramVersion | undefined {
  try {
    const data = asObject(JSON.parse(text));
    const luck = asText(data['luck']);
    const numbers = /^(\d{1,6})\.(\d{1,6})\.(\d{1,6})$/.exec(asText(data['contract']));
    // The version is shown and logged, so it can only be a short name.
    if (asInteger(data['schemaVersion'], 0) !== supportedVersionLayout || numbers === null || !/^[\w.+-]{1,40}$/.test(luck)) {
      return undefined;
    }
    return { luck, contract: [Number(numbers[1]), Number(numbers[2]), Number(numbers[3])] };
  } catch (error) {
    if (error instanceof ShapeError || error instanceof SyntaxError) {
      return undefined;
    }
    throw error;
  }
}
