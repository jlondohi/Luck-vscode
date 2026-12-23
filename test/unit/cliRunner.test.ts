import * as assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { childEnvironment, ProcessRunner } from '../../src/cli/cliRunner';
import { checkExecutable } from '../../src/cli/executable';

const cwd = tmpdir();
const runner = new ProcessRunner();

function node(script: string, args: string[] = [], timeoutMs?: number) {
  return runner.start({
    executable: process.execPath,
    args: ['-e', script, '--', ...args],
    cwd,
    ...(timeoutMs === undefined ? {} : { timeoutMs })
  });
}

describe('ProcessRunner', () => {
  it('passes every argument unchanged, without a shell', async () => {
    const args = ['a b', 'niño 東京', '"quoted"', '%PATH%', '$HOME', '& echo x', 'back\\slash\\', ''];
    const exit = await node('process.stdout.write(JSON.stringify(process.argv.slice(1)))', args).finished;
    assert.deepEqual(JSON.parse(Buffer.from(exit.stdout).toString('utf8')), args);
    assert.equal(exit.code, 0);
  });

  it('returns the exit code and the errors', async () => {
    const exit = await node('process.stderr.write("bad"); process.exitCode = 3').finished;
    assert.equal(exit.code, 3);
    assert.equal(Buffer.from(exit.stderr).toString(), 'bad');
  });

  it('keeps only the end of a long output', async () => {
    const exit = await node('process.stdout.write("x".repeat(5e6) + "end")').finished;
    assert.equal(exit.stdout.length, 1024 * 1024);
    assert.ok(Buffer.from(exit.stdout).toString().endsWith('end'));
  });

  it('rejects when the program does not exist', async () => {
    const missing = path.join(cwd, 'luck-does-not-exist');
    await assert.rejects(runner.start({ executable: missing, args: [], cwd }).finished, { code: 'ENOENT' });
  });

  it('ends a program that takes too long', async () => {
    const exit = await node('setInterval(() => {}, 1000)', [], 300).finished;
    assert.equal(exit.timedOut, true);
    assert.notEqual(exit.code, 0);
  });

  it('interrupts a program', async () => {
    const child = node('process.on("SIGINT", () => process.exit(130)); setInterval(() => {}, 1000)');
    setTimeout(() => {
      child.interrupt();
    }, 700);
    const exit = await child.finished;
    if (process.platform === 'win32') {
      assert.equal(exit.signal, 'SIGINT');
    } else {
      assert.equal(exit.code, 130);
    }
  });
});

describe('childEnvironment', () => {
  it('removes only what VS Code adds', () => {
    const source = { PATH: 'p', ELECTRON_RUN_AS_NODE: '1', VSCODE_PID: '2', NODE_OPTIONS: 'x', ODBCINI: 'i' };
    assert.deepEqual(childEnvironment(source), { PATH: 'p', ODBCINI: 'i' });
  });
});

describe('checkExecutable', () => {
  it('names each problem', async () => {
    assert.equal(await checkExecutable('', runner), 'not-set');
    assert.equal(await checkExecutable('Luck', runner), 'not-absolute');
    assert.equal(await checkExecutable(path.join(cwd, 'luck-does-not-exist'), runner), 'not-found');
    assert.equal(await checkExecutable(cwd, runner), 'not-found');
    assert.equal(await checkExecutable(__filename, runner), 'not-started');
    assert.equal(await checkExecutable(process.execPath, runner), 'not-supported');
  });
});
