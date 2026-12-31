import * as assert from 'node:assert/strict';
import { childEnvironment, windowEnvironment } from '../../src/cli/childEnvironment';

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

  it('gives a window also the user and the screen, but no secret', () => {
    const linux = { HOME: '/h', USER: 'u', WAYLAND_DISPLAY: 'w', GITHUB_TOKEN: 'x', VSCODE_PID: '2' };
    assert.deepEqual(windowEnvironment(linux, 'linux'), { HOME: '/h', USER: 'u', WAYLAND_DISPLAY: 'w' });
    const windows = { Path: 'p', UserName: 'u', 'ProgramFiles(x86)': 'f', AWS_SECRET_ACCESS_KEY: 'x', DRIVER_HOME: 'd' };
    assert.deepEqual(windowEnvironment(windows, 'win32', ['DRIVER_HOME']), { Path: 'p', UserName: 'u', 'ProgramFiles(x86)': 'f', DRIVER_HOME: 'd' });
  });

  it('never passes the variables of VS Code and Node.js', () => {
    const source = { ELECTRON_RUN_AS_NODE: '1', VSCODE_PID: '2', NODE_OPTIONS: 'x' };
    assert.deepEqual(childEnvironment(source, 'win32', Object.keys(source)), {});
  });
});
