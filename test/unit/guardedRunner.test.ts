import * as assert from 'node:assert/strict';
import { GuardedRunner, UntrustedWorkspaceError } from '../../src/cli/guardedRunner';
import { FakeRunner } from '../fakeRunner';

const invocation = { executable: '/opt/Luck', args: ['--help'], cwd: '/opt' };

describe('GuardedRunner', () => {
  it('starts nothing without trust, and checks it on every start', () => {
    const inner = new FakeRunner();
    let trusted = false;
    const runner = new GuardedRunner(inner, () => trusted);
    assert.throws(() => runner.start(invocation), UntrustedWorkspaceError);
    assert.equal(inner.invocations.length, 0);
    trusted = true;
    runner.start(invocation);
    assert.deepEqual(inner.invocations, [invocation]);
  });
});
