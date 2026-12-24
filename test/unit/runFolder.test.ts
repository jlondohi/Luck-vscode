import * as assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { createRunFolder, pruneRunFolders } from '../../src/cli/runFolder';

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

  it('accepts a storage that does not exist yet', async () => {
    await pruneRunFolders(path.join(storage, 'missing'), 1);
  });
});
