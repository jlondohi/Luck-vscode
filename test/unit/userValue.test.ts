import * as assert from 'node:assert/strict';
import { userInteger, userNames, userText } from '../../src/configuration/userValue';

describe('settings of the user', () => {
  it('ignores the values of the workspace and its folders', () => {
    const hostile = { workspaceValue: '/project/Luck', workspaceFolderValue: '/project/Luck', defaultValue: '' };
    assert.equal(userText(hostile as object), '');
    assert.equal(userText({ ...hostile, globalValue: ' /opt/Luck ' }), '/opt/Luck');
    assert.deepEqual(userNames({ workspaceValue: ['TOKEN'] } as object), []);
  });

  it('takes a whole number of the user, or the fallback', () => {
    const read = (setting: object) => userInteger(setting, { minimum: 0, maximum: 100, fallback: 10 });
    assert.equal(read({ globalValue: 0 }), 0);
    assert.equal(read({ globalValue: 100 }), 100);
    for (const value of [undefined, -1, 101, 1.5, '5', null]) {
      assert.equal(read({ globalValue: value, workspaceValue: 50 }), 10);
    }
  });

  it('ignores values of another type', () => {
    assert.equal(userText(undefined), '');
    assert.equal(userText({ globalValue: 5 }), '');
    assert.deepEqual(userNames({ globalValue: 'PATH' }), []);
    assert.deepEqual(userNames({ globalValue: ['DRIVER_HOME', 'A=B', '', 7] }), ['DRIVER_HOME']);
  });
});
