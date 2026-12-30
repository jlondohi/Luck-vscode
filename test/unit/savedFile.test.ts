import * as assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { moveFile, moveToFreeName } from '../../src/cli/savedFile';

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

  it('never replaces another file in the folder of downloads', async () => {
    writeFileSync(path.join(folder, 'report-01.csv'), 'of the user');
    const [first, second] = await Promise.all([moveToFreeName(write('a'), folder), moveToFreeName(write('b'), folder)]);
    assert.notEqual(first, second);
    assert.equal(readFileSync(path.join(folder, 'report-01.csv'), 'utf8'), 'of the user');
    assert.deepEqual([first, second].map((file) => path.basename(file)).sort(), ['report-01 (1).csv', 'report-01 (2).csv']);
    assert.deepEqual([first, second].map((file) => readFileSync(file, 'utf8')).sort(), ['a', 'b']);
  });

  it('leaves nothing behind when the file cannot be moved', async () => {
    await assert.rejects(moveToFreeName(path.join(folder, 'run', 'missing.csv'), folder), { code: 'ENOENT' });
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
