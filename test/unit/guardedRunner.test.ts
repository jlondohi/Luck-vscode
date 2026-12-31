import * as assert from 'node:assert/strict';
import { GuardedRunner, UntrustedWorkspaceError } from '../../src/cli/guardedRunner';
import { FakeRunner } from '../fakeRunner';

const invocation = { executable: '/opt/Luck', args: ['--help'], cwd: '/opt' };

describe('GuardedRunner', () => {
  it('starts nothing without trust, and checks it on every start', async () => {
    const inner = new FakeRunner();
    let trusted = false;
    const runner = new GuardedRunner(inner, () => trusted);
    assert.throws(() => runner.start(invocation), UntrustedWorkspaceError);
    const window = { executable: '/opt/Luck', args: ['a.sql'], cwd: '/opt', waitMs: 1 };
    await assert.rejects(runner.open(window), UntrustedWorkspaceError);
    assert.equal(inner.invocations.length + inner.windows.length, 0);
    trusted = true;
    runner.start(invocation);
    assert.deepEqual(inner.invocations, [invocation]);
    await runner.open(window);
    assert.deepEqual(inner.windows, [window]);
  });
});
