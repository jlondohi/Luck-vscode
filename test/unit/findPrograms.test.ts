import * as assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { programName } from '../../src/cli/executable';
import { findPrograms, searchFolders } from '../../src/cli/findPrograms';

describe('search of the program', () => {
  let root = '';
  before(() => {
    root = mkdtempSync(path.join(tmpdir(), 'luck find ñ '));
    // Empty files: nothing here can be executed.
    for (const folder of ['Luck', 'luck-1.3.0-windows/Luck', 'Lucky', 'other/Luck', 'project/Luck']) {
      mkdirSync(path.join(root, folder), { recursive: true });
    }
    for (const folder of ['Luck', 'luck-1.3.0-windows/Luck', 'other/Luck', 'project/Luck']) {
      writeFileSync(path.join(root, folder, programName()), '');
    }
  });
  after(() => {
    rmSync(root, { recursive: true });
  });

  it('finds the folder of LUCK, also inside the one of the downloaded file', async () => {
    const found = await findPrograms([root, path.join(root, 'missing')], []);
    assert.deepEqual(found.sort(), [
      path.join(root, 'Luck', programName()), path.join(root, 'luck-1.3.0-windows', 'Luck', programName())
    ].sort());
  });

  it('never offers a program of the open project', async () => {
    const project = path.join(root, 'project');
    assert.deepEqual(await findPrograms([project], [project]), []);
    assert.equal((await findPrograms([project], [])).length, 1);
  });

  it('looks only in absolute folders, once each', () => {
    const home = path.resolve('/home/ana');
    for (const platform of ['win32', 'linux'] as const) {
      const folders = searchFolders({ LOCALAPPDATA: 'relative', ProgramFiles: home }, platform, home);
      assert.ok(folders.includes(path.join(home, 'Downloads')));
      assert.ok(folders.every((folder) => path.isAbsolute(folder)));
      assert.equal(new Set(folders).size, folders.length);
    }
  });
});
