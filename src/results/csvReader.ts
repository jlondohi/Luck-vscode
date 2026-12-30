import { open } from 'node:fs/promises';

/** The rows of a saved file that the table can show. */
export interface CsvTable {
  readonly columns: readonly string[];
  readonly rows: readonly (readonly string[])[];
  /** The file has more rows than the ones read. */
  readonly hasMore: boolean;
  /** How much of the file was read. */
  readonly bytes: number;
}

export interface CsvOptions {
  /** The separator that LUCK told, if any. */
  readonly separator?: string | null;
  /** The most rows to read. */
  readonly limit: number;
  readonly maxBytes?: number;
}

const maxFileBytes = 64 * 1024 * 1024;
/** LUCK writes `;` where the decimal separator of the system is a comma. */
const separators = [',', ';'] as const;
const sampleRecords = 50;

/** Reads up to `limit` records. The last one is left out when `isCut` and it has no end. */
export function parseCsv(text: string, separator: string, limit: number, isCut = false): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let field = '';
  let quoted = false;
  let position = 0;
  while (position < text.length && records.length < limit) {
    const char = text.charAt(position);
    position += 1;
    if (quoted) {
      if (char !== '"') {
        field += char;
      } else if (text.charAt(position) === '"') {
        field += '"';
        position += 1;
      } else {
        quoted = false;
      }
    } else if (char === '"' && field === '') {
      quoted = true;
    } else if (char === separator) {
      record.push(field);
      field = '';
    } else if (char === '\n') {
      record.push(field.endsWith('\r') ? field.slice(0, -1) : field);
      records.push(record);
      record = [];
      field = '';
    } else {
      field += char;
    }
  }
  if (records.length < limit && !isCut && !text.endsWith('\n') && text !== '') {
    records.push([...record, field]);
  }
  return records;
}

/**
 * Finds the separator of a file: the one that gives every record the same number of fields. A name
 * can hold the other one without quotes, so the header alone is not enough.
 */
export function detectSeparator(text: string, isCut = false): string {
  let best = { separator: ',', isEven: false, fields: 0 };
  for (const separator of separators) {
    const records = parseCsv(text, separator, sampleRecords, isCut);
    const fields = records[0]?.length ?? 0;
    const isEven = records.every((record) => record.length === fields);
    if (isEven === best.isEven ? fields > best.fields : isEven) {
      best = { separator, isEven, fields };
    }
  }
  return best.separator;
}

/** Reads the beginning of a saved file. The caller has already checked its path. */
export async function readCsv(file: string, { separator: known, limit, maxBytes = maxFileBytes }: CsvOptions): Promise<CsvTable> {
  const handle = await open(file, 'r');
  try {
    const { size } = await handle.stat();
    const buffer = Buffer.alloc(Math.min(size, maxBytes, maxFileBytes));
    let length = 0;
    while (length < buffer.length) {
      const { bytesRead } = await handle.read(buffer, length, buffer.length - length, length);
      if (bytesRead === 0) {
        break;
      }
      length += bytesRead;
    }
    const isCut = size > length;
    const text = new TextDecoder('utf-8').decode(buffer.subarray(0, length));
    const separator = separators.find((value) => value === known) ?? detectSeparator(text, isCut);
    // The header, and one more row to know whether there are more.
    const [columns = [], ...rows] = parseCsv(text, separator, limit + 2, isCut);
    return { columns, rows: rows.slice(0, limit), hasMore: isCut || rows.length > limit, bytes: length };
  } finally {
    await handle.close();
  }
}
