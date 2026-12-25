import * as assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { createRunFolder, isSavedOutput, pruneRunFolders } from '../../src/cli/runFolder';

describe('run folders', () => {
  let storage: string;
  beforeEach(() => {
    storage = mkdtempSync(path.join(tmpdir(), 'luck runs ñ-'));
  });
  afterEach(() => {
    rmSync(storage, { recursive: true, force: true });
  });

  function addRun(name: string, withSummary: boolean): void {
    mkdirSync(path.join(storage, 'runs', name), { recursive: true });
    if (withSummary) {
      writeFileSync(path.join(storage, 'runs', name, 'summary.json'), '{}');
    }
  }

  it('gives each run its own empty folder', async () => {
    const [first, second] = await Promise.all([createRunFolder(storage), createRunFolder(storage)]);
    assert.notEqual(first.folder, second.folder);
    assert.deepEqual(readdirSync(first.folder), []);
    assert.equal(path.dirname(first.summaryFile), first.folder);
    assert.equal(path.dirname(first.outputFolder), first.folder);
  });

  it('deletes the other old runs when one of them is in use', async () => {
    const names = [3000, 2000, 1000].map((age) => `${Date.now() - age}-aaaaaa`);
    for (const name of names) {
      addRun(name, true);
    }
    const remove = (folder: string): Promise<void> => {
      if (path.basename(folder) === names[1]) {
        return Promise.reject(new Error('EBUSY'));
      }
      rmSync(folder, { recursive: true });
      return Promise.resolve();
    };
    await assert.rejects(pruneRunFolders(storage, 1, remove), AggregateError);
    assert.deepEqual(readdirSync(path.join(storage, 'runs')).sort(), names.slice(1));
  });

  it('deletes only old runs that ended', async () => {
    const now = Date.now();
    addRun('1000000000000-aaaaaa', false);
    addRun(`${now - 3000}-bbbbbb`, true);
    addRun(`${now - 2000}-cccccc`, false);
    addRun(`${now - 1000}-dddddd`, true);
    addRun('something else', true);
    await pruneRunFolders(storage, 1);
    assert.deepEqual(
      readdirSync(path.join(storage, 'runs')).sort(),
      [`${now - 2000}-cccccc`, `${now - 1000}-dddddd`, 'something else'].sort()
    );
  });

  it('accepts only the files that the run saved', async () => {
    const { folder, outputFolder } = await createRunFolder(storage);
    const outside = path.join(folder, 'outside');
    for (const parent of [outputFolder, outside]) {
      mkdirSync(parent);
      writeFileSync(path.join(parent, 'año-01.csv'), 'a\n1\n');
    }
    writeFileSync(path.join(outputFolder, 'tool.exe'), '');
    mkdirSync(path.join(outputFolder, 'folder.csv'));
    // A junction needs no privileges on Windows; Linux ignores the type.
    symlinkSync(outside, path.join(outputFolder, 'link'), 'junction');

    assert.equal(await isSavedOutput(outputFolder, path.join(outputFolder, 'año-01.csv')), true);
    for (const refused of [
      path.join(outside, 'año-01.csv'),
      `${outputFolder}${path.sep}..${path.sep}outside${path.sep}año-01.csv`,
      path.join(outputFolder, 'link', 'año-01.csv'),
      path.join(outputFolder, 'tool.exe'),
      path.join(outputFolder, 'tool.exe:x.csv'),
      path.join(outputFolder, 'folder.csv'),
      path.join(outputFolder, 'missing.csv'),
      '//synthetic.invalid/share/a.csv',
      'año-01.csv',
      ''
    ]) {
      assert.equal(await isSavedOutput(outputFolder, refused), false, refused);
    }
  });

  it('accepts a storage that does not exist yet', async () => {
    await pruneRunFolders(path.join(storage, 'missing'), 1);
  });
});
