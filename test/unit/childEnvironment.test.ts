import * as assert from 'node:assert/strict';
import { childEnvironment } from '../../src/cli/childEnvironment';

describe('childEnvironment', () => {
  it('passes only the variables of the contract on Linux', () => {
    const source = { HOME: '/h', PATH: '/bin', ODBCINI: '/i', LC_ALL: 'C', GITHUB_TOKEN: 'x', home: 'other' };
    assert.deepEqual(childEnvironment(source, 'linux'), { HOME: '/h', PATH: '/bin', ODBCINI: '/i', LC_ALL: 'C' });
  });

  it('ignores the case of the names on Windows', () => {
    const source = { Path: 'p', SystemRoot: 's', UserProfile: 'u', AWS_SECRET_ACCESS_KEY: 'x' };
    assert.deepEqual(childEnvironment(source, 'win32'), { Path: 'p', SystemRoot: 's', UserProfile: 'u' });
  });

  it('adds the names of the user', () => {
    assert.deepEqual(childEnvironment({ DRIVER_HOME: 'd', OTHER: 'o' }, 'linux', ['DRIVER_HOME']), { DRIVER_HOME: 'd' });
  });

  it('never passes the variables of VS Code and Node.js', () => {
    const source = { ELECTRON_RUN_AS_NODE: '1', VSCODE_PID: '2', NODE_OPTIONS: 'x' };
    assert.deepEqual(childEnvironment(source, 'win32', Object.keys(source)), {});
  });
});
