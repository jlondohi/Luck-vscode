import * as assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { moveFile, moveToFreeName, savedFileName } from '../../src/cli/savedFile';

describe('saved files', () => {
  let folder = '';
  beforeEach(() => {
    folder = mkdtempSync(path.join(tmpdir(), 'luck saved ñ-'));
  });
  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  function write(text: string): string {
    const file = path.join(mkdtempSync(path.join(folder, 'run-')), 'report-01.csv');
    writeFileSync(file, text);
    return file;
  }

  it('have the local date and time as their name', () => {
    assert.equal(savedFileName(new Date(2026, 0, 2, 3, 4, 5)), '20260102-030405');
    assert.equal(savedFileName(new Date(2026, 11, 31, 23, 59, 58)), '20261231-235958');
  });

  it('never replaces another file in the folder of downloads', async () => {
    const name = '20260102-030405';
    writeFileSync(path.join(folder, `${name}.csv`), 'of the user');
    const [first, second] = await Promise.all([moveToFreeName(write('a'), folder, name), moveToFreeName(write('b'), folder, name)]);
    assert.notEqual(first, second);
    assert.equal(readFileSync(path.join(folder, `${name}.csv`), 'utf8'), 'of the user');
    assert.deepEqual([first, second].map((file) => path.basename(file)).sort(), [`${name}-2.csv`, `${name}-3.csv`]);
    assert.deepEqual([first, second].map((file) => readFileSync(file, 'utf8')).sort(), ['a', 'b']);
  });

  it('leaves nothing behind when the file cannot be moved', async () => {
    await assert.rejects(moveToFreeName(path.join(folder, 'run', 'missing.csv'), folder, 'saved'), { code: 'ENOENT' });
    assert.deepEqual(readdirSync(folder), []);
  });

  it('replaces the file that the user chose', async () => {
    const target = path.join(folder, 'chosen.csv');
    writeFileSync(target, 'old');
    const file = write('new');
    await moveFile(file, target);
    assert.equal(readFileSync(target, 'utf8'), 'new');
    assert.equal(existsSync(file), false);
  });
});
