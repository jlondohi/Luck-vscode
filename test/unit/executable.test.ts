import * as assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { checkLocation, isInside, probeExecutable } from '../../src/cli/executable';
import { FakeRunner } from '../fakeRunner';

const programName = process.platform === 'win32' ? 'Luck-cli.exe' : 'Luck';
const help = '--silent --path P --dsn N --summary FILE --params-file FILE --output O --format csv --list-dsn';

describe('checkLocation', () => {
  let root = '';
  let program = '';
  before(() => {
    root = mkdtempSync(path.join(tmpdir(), 'luck ñ '));
    mkdirSync(path.join(root, 'app'));
    mkdirSync(path.join(root, 'project'));
    program = path.join(root, 'app', programName);
    // Empty files: nothing here can be executed.
    writeFileSync(program, '');
    writeFileSync(path.join(root, 'project', programName), '');
    writeFileSync(path.join(root, 'app', 'other.exe'), '');
    symlinkSync(path.join(root, 'project'), path.join(root, 'link'), 'junction');
  });
  after(() => {
    rmSync(root, { recursive: true });
  });

  it('accepts a program outside the workspace', async () => {
    assert.equal(await checkLocation(program, [path.join(root, 'project')]), undefined);
    assert.equal(await checkLocation(program, []), undefined);
  });

  it('names each problem', async () => {
    assert.equal(await checkLocation('', []), 'not-set');
    assert.equal(await checkLocation(programName, []), 'not-absolute');
    assert.equal(await checkLocation(path.join(root, 'app', 'other.exe'), []), 'not-luck');
    assert.equal(await checkLocation(path.join(root, 'missing', programName), []), 'not-found');
  });

  it('refuses a program of the project, also through a link', async () => {
    const project = path.join(root, 'project');
    assert.equal(await checkLocation(path.join(project, programName), [project]), 'in-workspace');
    assert.equal(await checkLocation(path.join(root, 'link', programName), [project]), 'in-workspace');
    assert.equal(await checkLocation(path.join(project, programName), [path.join(root, 'link')]), 'in-workspace');
  });
});

describe('isInside', () => {
  it('does not confuse names that start the same', () => {
    const folder = path.resolve('/work/project');
    assert.equal(isInside(folder, path.join(folder, 'bin', 'a')), true);
    assert.equal(isInside(folder, path.join(folder, '..a')), true);
    assert.equal(isInside(folder, path.resolve('/work/project-2/a')), false);
    assert.equal(isInside(folder, path.resolve('/work')), false);
  });
});

describe('probeExecutable', () => {
  const executable = path.resolve('/opt', programName);

  it('asks only for the help', async () => {
    const runner = new FakeRunner({ stdout: help });
    assert.deepEqual(await probeExecutable(executable, runner), {
      problem: undefined, features: { canLimit: false, canStop: false, canListParameters: false, canChooseStatements: false }
    });
    assert.deepEqual(runner.invocations.map(({ args }) => args), [['--help']]);
  });

  it('finds out which optional features the program has', async () => {
    const newer = new FakeRunner({ stdout: `${help} --limit N --stop-on-stdin --list-params FILE --list-statements FILE --statements N --expect-sha256 HASH` });
    assert.deepEqual(await probeExecutable(executable, newer), {
      problem: undefined, features: { canLimit: true, canStop: true, canListParameters: true, canChooseStatements: true }
    });
  });

  it('refuses other programs and older versions', async () => {
    const problemOf = async (runner: FakeRunner) => (await probeExecutable(executable, runner)).problem;
    assert.equal(await problemOf(new FakeRunner({ stdout: '--silent' })), 'not-supported');
    assert.equal(await problemOf(new FakeRunner({ code: 1, stdout: help })), 'not-supported');
    assert.equal(await problemOf(new FakeRunner(new Error('EACCES'))), 'not-started');
  });
});
