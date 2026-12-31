import * as assert from 'node:assert/strict';
import { parseProgramVersion } from '../../src/summary/programVersion';

describe('version of the program', () => {
  const told = (values: object) => parseProgramVersion(JSON.stringify({ schemaVersion: 1, luck: '1.4.0', contract: '1.7.0', ...values }));

  it('is read from the answer of the contract, also with new fields', () => {
    assert.deepEqual(told({ later: true }), { luck: '1.4.0', contract: [1, 7, 0] });
    assert.deepEqual(told({ luck: '1.4.0-rc.1' })?.luck, '1.4.0-rc.1');
  });

  it('is unknown with another answer', () => {
    for (const values of [
      { schemaVersion: 2 }, { luck: 14 }, { luck: '' }, { luck: '[a](command:x)' }, { luck: 'x'.repeat(41) }, { contract: '1.7' }, { contract: null }
    ]) {
      assert.equal(told(values), undefined, JSON.stringify(values));
    }
    assert.equal(parseProgramVersion('usage: Luck'), undefined);
    assert.equal(parseProgramVersion('[]'), undefined);
  });
});
