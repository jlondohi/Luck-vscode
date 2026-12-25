import * as assert from 'node:assert/strict';
import * as path from 'node:path';
import { buildRunArguments, isValidDataSource } from '../../src/cli/cliArguments';

const folder = path.resolve('/work/niño 東京');
const sqlFile = path.join(folder, 'my report.sql');
const summaryFile = path.join(folder, 'summary.json');

describe('buildRunArguments', () => {
  it('keeps spaces and Unicode inside one argument', () => {
    assert.deepEqual(buildRunArguments({ sqlFile, dataSource: 'Año 1', summaryFile }), [
      '--silent', '--path', sqlFile, '--dsn=Año 1', '--summary', summaryFile
    ]);
  });

  it('adds the parameter file and the output', () => {
    const parameterFile = path.join(folder, 'my report.sqlp');
    const args = buildRunArguments({
      sqlFile, dataSource: '-odd', summaryFile, parameterFile, output: { folder, format: 'ndjson' }
    });
    assert.ok(args.includes('--dsn=-odd'));
    assert.deepEqual(args.slice(-6), ['--params-file', parameterFile, '--output', folder, '--format', 'ndjson']);
  });

  it('adds a limit of rows and refuses the ones out of the contract', () => {
    const withLimit = (limit: number) =>
      buildRunArguments({ sqlFile, dataSource: 'A', summaryFile, output: { folder, format: 'csv', limit } });
    assert.deepEqual(withLimit(10_000).slice(-2), ['--limit', '10000']);
    assert.equal(withLimit(2_147_483_646).at(-1), '2147483646');
    for (const limit of [0, -1, 1.5, NaN, 2_147_483_647]) {
      assert.throws(() => withLimit(limit), RangeError);
    }
  });

  it('asks for the stop request only when it is supported', () => {
    const options = { sqlFile, dataSource: 'A', summaryFile };
    assert.equal(buildRunArguments({ ...options, stopOnInput: true }).at(-1), '--stop-on-stdin');
    assert.ok(!buildRunArguments({ ...options, stopOnInput: false }).includes('--stop-on-stdin'));
  });

  it('refuses relative paths and other files', () => {
    assert.throws(() => buildRunArguments({ sqlFile: 'a.sql', dataSource: 'A', summaryFile }), RangeError);
    assert.throws(() => buildRunArguments({ sqlFile: path.join(folder, 'a.txt'), dataSource: 'A', summaryFile }), RangeError);
    assert.throws(() => buildRunArguments({ sqlFile, dataSource: 'A;PWD=x', summaryFile }), RangeError);
  });
});

describe('isValidDataSource', () => {
  for (const name of ['', '  ', 'A;UID=x', '{A}', 'A\nB', 'A\0']) {
    it(`refuses ${JSON.stringify(name)}`, () => {
      assert.equal(isValidDataSource(name), false);
    });
  }
  it('accepts spaces and Unicode', () => {
    assert.equal(isValidDataSource('Ventas Bogotá 2'), true);
  });
});
