import * as assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { ProcessRunner } from '../../src/cli/cliRunner';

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

  it('asks a program to stop through its standard input, on every system', async () => {
    const script =
      'process.stdin.on("data", (text) => { process.stdout.write(text); process.exitCode = 130; process.stdin.destroy(); })';
    const child = runner.start({ executable: process.execPath, args: ['-e', script], cwd, stopOnInput: true });
    child.interrupt();
    const exit = await child.finished;
    assert.equal(exit.code, 130);
    assert.equal(Buffer.from(exit.stdout).toString(), 'stop\n');
    // Too late: it changes nothing.
    child.interrupt();
  });

  it('waits for a program that never reads its input', async () => {
    const child = runner.start({
      executable: process.execPath, args: ['-e', 'setTimeout(() => {}, 300)'], cwd, stopOnInput: true
    });
    child.interrupt();
    assert.equal((await child.finished).code, 0);
  });

  it('ends at once a program that ignores the interruption', async () => {
    const child = node('process.on("SIGINT", () => {}); setInterval(() => {}, 1000)');
    setTimeout(() => {
      child.terminate();
    }, 300);
    assert.equal((await child.finished).signal, 'SIGKILL');
  });

  it('opens a program that outlives the wait, and tells how one that ends did it', async () => {
    const open = (script: string, waitMs: number) =>
      runner.open({ executable: process.execPath, args: ['-e', script], cwd, waitMs });
    // It ends by itself soon after: nothing is left behind.
    assert.deepEqual(await open('setTimeout(() => {}, 1500)', 200), { isOpen: true });
    assert.deepEqual(await open('process.exitCode = 2', 20_000), { isOpen: false, code: 2 });
    assert.deepEqual(await open('', 20_000), { isOpen: false, code: 0 });
    // A text longer than what a pipe holds arrives complete.
    const input = 'año 😀;'.repeat(50_000);
    const reader = `let n = 0; process.stdin.on('data', (part) => { n += part.length; }).on('end', () => { process.exitCode = n === ${Buffer.byteLength(input)} ? 7 : 1; })`;
    assert.deepEqual(
      await runner.open({ executable: process.execPath, args: ['-e', reader], cwd, waitMs: 20_000, input }), { isOpen: false, code: 7 }
    );
    await assert.rejects(
      runner.open({ executable: path.join(cwd, 'luck-does-not-exist'), args: [], cwd, waitMs: 20_000 }), { code: 'ENOENT' }
    );
  });

  it('does not pass the other variables of the environment', async () => {
    process.env['LUCK_TEST_SECRET'] = 'synthetic';
    try {
      const exit = await node('process.stdout.write(String("LUCK_TEST_SECRET" in process.env))').finished;
      assert.equal(Buffer.from(exit.stdout).toString(), 'false');
    } finally {
      delete process.env['LUCK_TEST_SECRET'];
    }
  });
});
