import * as assert from 'node:assert/strict';
import { decodeConsole, hasRequiredOptions, hasStatementOptions, parseDataSources } from '../../src/cli/cliOutput';

describe('console output', () => {
  it('reads UTF-8 and the Windows code page', () => {
    assert.equal(decodeConsole(Buffer.from('Año 東京', 'utf8')), 'Año 東京');
    assert.equal(decodeConsole(Buffer.from('Año', 'latin1')), 'Año');
  });

  it('takes only the lines that name a data source', () => {
    assert.deepEqual(parseDataSources('LUCK_DEMO\tSQLite3\r\nMy data\tDriver\tX\n\n'), [
      { name: 'LUCK_DEMO', driver: 'SQLite3' },
      { name: 'My data', driver: 'Driver\tX' }
    ]);
    assert.deepEqual(parseDataSources('No ODBC data source is defined (Windows).\n'), []);
  });

  it('recognizes the options of the contract', () => {
    const help = '--silent --path P --dsn N --summary FILE --params-file F --output O --format csv --list-dsn';
    assert.equal(hasRequiredOptions(help), true);
    assert.equal(hasRequiredOptions(help.replace('--summary', '--summary-old')), false);
    assert.equal(hasRequiredOptions(help.replace('--dsn N', '')), false);
    assert.equal(hasRequiredOptions(''), false);
    // The list alone is not enough: its name contains the one of the other option.
    assert.equal(hasStatementOptions('--list-statements FILE --expect-sha256 HASH'), false);
    assert.equal(hasStatementOptions('--list-statements FILE --expect-sha256 HASH --statements N,N'), true);
  });
});
