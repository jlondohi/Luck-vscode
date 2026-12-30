import * as assert from 'node:assert/strict';
import * as path from 'node:path';
import { buildParameterArguments } from '../../src/cli/cliArguments';
import { parseParameterList } from '../../src/summary/parameterList';

// Example of the documentation of LUCK, contract 1.3.0.
const example = `{"schemaVersion": 1, "file": "report.sql", "paramsFile": "values.sqlp", "parameters": [
  {"key": "{region:str}", "name": "region", "type": "str", "default": null, "value": "North", "origin": "file", "missing": false, "problem": null},
  {"key": "{since:date=today-7}", "name": "since", "type": "date", "default": "today-7", "value": "today-7", "origin": "default", "missing": false, "problem": null},
  {"key": "{year}", "name": "year", "type": null, "default": null, "value": null, "origin": null, "missing": true, "problem": null}
]}`;

describe('list of parameters', () => {
  it('reads the example of the contract', () => {
    const parameters = parseParameterList(example);
    assert.deepEqual(parameters?.map(({ key, value, origin, missing }) => [key, value, origin, missing]), [
      ['{region:str}', 'North', 'file', false],
      ['{since:date=today-7}', 'today-7', 'default', false],
      ['{year}', null, null, true]
    ]);
  });

  it('refuses another layout', () => {
    for (const text of ['', '[]', '{"schemaVersion":1}', example.replace('1,', '2,'), example.replace('false', '"no"')]) {
      assert.equal(parseParameterList(text), undefined);
    }
  });

  it('asks for them without a data source', () => {
    const sqlFile = path.resolve('/work/my report.sql');
    const values = path.resolve('/work/values.sqlp');
    assert.deepEqual(buildParameterArguments(sqlFile), ['--list-params', sqlFile]);
    assert.deepEqual(buildParameterArguments(sqlFile, values), ['--list-params', sqlFile, '--params-file', values]);
    assert.throws(() => buildParameterArguments('a.sql'), RangeError);
  });
});
