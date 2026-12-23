import * as assert from 'node:assert/strict';
import { userNames, userText } from '../../src/configuration/userValue';

describe('settings of the user', () => {
  it('ignores the values of the workspace and its folders', () => {
    const hostile = { workspaceValue: '/project/Luck', workspaceFolderValue: '/project/Luck', defaultValue: '' };
    assert.equal(userText(hostile as object), '');
    assert.equal(userText({ ...hostile, globalValue: ' /opt/Luck ' }), '/opt/Luck');
    assert.deepEqual(userNames({ workspaceValue: ['TOKEN'] } as object), []);
  });

  it('ignores values of another type', () => {
    assert.equal(userText(undefined), '');
    assert.equal(userText({ globalValue: 5 }), '');
    assert.deepEqual(userNames({ globalValue: 'PATH' }), []);
    assert.deepEqual(userNames({ globalValue: ['DRIVER_HOME', 'A=B', '', 7] }), ['DRIVER_HOME']);
  });
});
