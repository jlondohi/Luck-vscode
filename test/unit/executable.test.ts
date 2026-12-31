import * as assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { checkLocation, findWindowProgram, isInside, probeExecutable } from '../../src/cli/executable';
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

describe('findWindowProgram', () => {
  let folder = '';
  beforeEach(() => {
    folder = mkdtempSync(path.join(tmpdir(), 'luck window ñ '));
  });
  afterEach(() => {
    rmSync(folder, { recursive: true });
  });

  it('is the one with a window when Windows has both, and never one of the project', async () => {
    const program = path.join(folder, programName);
    // As in the Microsoft Store: only the command line can be started.
    assert.equal(await findWindowProgram(program, []), program);
    writeFileSync(path.join(folder, 'Luck.exe'), '');
    const expected = process.platform === 'win32' ? path.join(folder, 'Luck.exe') : program;
    assert.equal(await findWindowProgram(program, []), expected);
    assert.equal(await findWindowProgram(program, [folder]), program);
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
      problem: undefined, version: undefined,
      features: {
        canLimit: false, canStop: false, canListParameters: false, canChooseStatements: false, canProtectFormulas: false, canOpenFiles: false,
        canListSnippets: false, canOpenText: false
      }
    });
    assert.deepEqual(runner.invocations.map(({ args }) => args), [['--help']]);
  });

  it('finds out which optional features the program has', async () => {
    const newer = new FakeRunner({ stdout: `${help} --limit N --stop-on-stdin --list-params FILE --list-statements FILE --statements N --expect-sha256 HASH --protect-formulas --list-snippets --new-tab-from-stdin` });
    assert.deepEqual(await probeExecutable(executable, newer), {
      problem: undefined, version: undefined,
      features: {
        canLimit: true, canStop: true, canListParameters: true, canChooseStatements: true, canProtectFormulas: true, canOpenFiles: false,
        canListSnippets: true, canOpenText: true
      }
    });
  });

  it('asks for the version only when the program can tell it', async () => {
    const version = '{"schemaVersion": 1, "luck": "1.4.0", "contract": "1.7.0"}\r\n';
    const runner = new FakeRunner({ stdout: `${help} --version` }, { '--version': version });
    const probe = await probeExecutable(executable, runner);
    assert.equal(probe.problem, undefined);
    assert.deepEqual(probe.version, { luck: '1.4.0', contract: [1, 7, 0] });
    assert.deepEqual(runner.invocations.map(({ args }) => args), [['--help'], ['--version']]);
    assert.equal(probe.features.canOpenFiles, true);
    const earlier = new FakeRunner({ stdout: `${help} --version` }, { '--version': version.replace('1.7.0', '1.6.9') });
    assert.equal((await probeExecutable(executable, earlier)).features.canOpenFiles, false);
  });

  it('refuses another contract, although the options have the same names', async () => {
    const probeOf = (version: string) => probeExecutable(executable, new FakeRunner({ stdout: `${help} --version` }, { '--version': version }));
    const later = await probeOf('{"schemaVersion": 1, "luck": "3.0.0", "contract": "2.0.0"}');
    assert.equal(later.problem, 'other-contract');
    assert.equal(later.version?.luck, '3.0.0');
    assert.equal(later.features.canLimit, false);
    assert.equal((await probeOf('{"schemaVersion": 2}')).problem, 'other-contract');
    assert.equal((await probeOf('')).problem, 'other-contract');
  });

  it('refuses other programs and older versions', async () => {
    const problemOf = async (runner: FakeRunner) => (await probeExecutable(executable, runner)).problem;
    assert.equal(await problemOf(new FakeRunner({ stdout: '--silent' })), 'not-supported');
    assert.equal(await problemOf(new FakeRunner({ code: 1, stdout: help })), 'not-supported');
    assert.equal(await problemOf(new FakeRunner(new Error('EACCES'))), 'not-started');
  });
});
