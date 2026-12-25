import * as assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { detectSeparator, parseCsv, readCsv, shownRows } from '../../src/results/csvReader';

describe('parseCsv', () => {
  it('reads quotes, separators and line breaks inside a field', () => {
    const text = 'a,"b ""x"", y"\r\n"line 1\nline 2",\r\n';
    assert.deepEqual(parseCsv(text, ',', 10), [['a', 'b "x", y'], ['line 1\nline 2', '']]);
  });

  it('keeps an empty line as a row, and a last row without a line break', () => {
    assert.deepEqual(parseCsv('a\n\n1', ',', 10), [['a'], [''], ['1']]);
    assert.deepEqual(parseCsv('a,b\n1,', ',', 10), [['a', 'b'], ['1', '']]);
    assert.deepEqual(parseCsv('', ',', 10), []);
  });

  it('stops at the limit and leaves out a row that was cut', () => {
    assert.deepEqual(parseCsv('a\n1\n2\n', ',', 2), [['a'], ['1']]);
    assert.deepEqual(parseCsv('a\n1\n2', ',', 10, true), [['a'], ['1']]);
    assert.deepEqual(parseCsv('a\n"1\n', ',', 10, true), [['a']]);
  });
});

describe('detectSeparator', () => {
  const cases: Record<string, [string, string]> = {
    comma: ['a,b\n1,2\n', ','],
    semicolon: ['a;b\n1,5;2\n', ';'],
    'one column': ['a\n1\n', ','],
    'one column with a comma in its name': ['a,b\n1\n', ';'],
    'names with the other separator': ['a,b;c,d,e\n1;2\n', ';'],
    'only a header': ['a;b\n', ';']
  };
  for (const [name, [text, expected]] of Object.entries(cases)) {
    it(`finds it: ${name}`, () => {
      assert.equal(detectSeparator(text), expected);
    });
  }
});

describe('readCsv', () => {
  it('reads Unicode and tells when there are more rows', async () => {
    const folder = mkdtempSync(path.join(tmpdir(), 'luck csv ñ-'));
    try {
      const file = path.join(folder, 'rows.csv');
      writeFileSync(file, 'texto;n\n"Bogotá; niño";1\n');
      assert.deepEqual(await readCsv(file), { columns: ['texto', 'n'], rows: [['Bogotá; niño', '1']], hasMore: false });
      // LUCK told the separator, or something that is not one.
      writeFileSync(file, 'a,b\n1\n');
      assert.deepEqual((await readCsv(file, ',')).columns, ['a', 'b']);
      assert.deepEqual((await readCsv(file, '|')).columns, ['a,b']);
      writeFileSync(file, `n\n${'1\n'.repeat(shownRows)}`);
      assert.equal((await readCsv(file)).hasMore, false);
      writeFileSync(file, `n\n${'1\n'.repeat(shownRows + 1)}`);
      const { rows, hasMore } = await readCsv(file);
      assert.deepEqual([rows.length, hasMore], [shownRows, true]);
      writeFileSync(file, '');
      assert.deepEqual(await readCsv(file), { columns: [], rows: [], hasMore: false });
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});
