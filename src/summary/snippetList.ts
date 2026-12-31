import { asArray, asInteger, asObject, asText, ShapeError } from './jsonReader';

/** Layout of the list that this version of the extension reads. */
const supportedSnippetListVersion = 1;

/** A piece of SQL to write in a file. */
export interface Template {
  readonly name: string;
  readonly text: string;
}

/** A piece of SQL that runs on the table or the statement of the cursor. */
export interface Assistant extends Template {
  /** `query` when its text runs as it is. The others need steps that only the window of LUCK has. */
  readonly kind: string;
}

/** What the person has in LUCK, in the order of its menus. */
export interface SnippetList {
  readonly templates: readonly Template[];
  readonly assistants: readonly Assistant[];
}

/**
 * The word that {table} takes, as in the window of LUCK: from the last space or ";" before the cursor to the
 * next one, in its line. Dots, quotes and parentheses are part of it.
 */
export function wordAt(line: string, character: number): string {
  const before = line.slice(0, character);
  const start = Math.max(before.lastIndexOf(' '), before.lastIndexOf(';')) + 1;
  const length = line.slice(character).search(/[ ;]/);
  return line.slice(start, length === -1 ? undefined : character + length).trim();
}

/** Puts the word and the statement of the cursor in the text of an assistant. */
export function fillAssistant(text: string, values: { readonly table: string; readonly query: string }): string {
  // Once for all: a brace inside a value is not replaced again.
  return text.replace(/\{(table|query)\}/g, (...[, name]) => (name === 'table' ? values.table : values.query));
}

function readTemplate(value: unknown): Template {
  const data = asObject(value);
  return { name: asText(data['name']), text: asText(data['text']) };
}

/** Reads the answer of LUCK, or returns undefined when it is not the agreed one. */
export function parseSnippetList(text: string): SnippetList | undefined {
  try {
    const data = asObject(JSON.parse(text));
    if (asInteger(data['schemaVersion'], 0) !== supportedSnippetListVersion) {
      return undefined;
    }
    return {
      templates: asArray(data['templates']).map(readTemplate),
      assistants: asArray(data['assistants']).map((item) => ({ ...readTemplate(item), kind: asText(asObject(item)['kind']) }))
    };
  } catch (error) {
    if (error instanceof ShapeError || error instanceof SyntaxError) {
      return undefined;
    }
    throw error;
  }
}
