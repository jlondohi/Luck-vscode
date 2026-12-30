import * as assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { companionOf, fileKey, isParameterFile } from '../../src/cli/parameterFile';

describe('parameter files', () => {
  it('finds the name of the companion', () => {
    const folder = path.resolve('/work/niño');
    assert.equal(companionOf(path.join(folder, 'a.b report.SQL')), path.join(folder, 'a.b report.sqlp'));
  });

  it('ignores the case only on Windows', () => {
    assert.equal(fileKey('A.sql') === fileKey('a.SQL'), process.platform === 'win32');
  });

  it('accepts only existing .sqlp files', async () => {
    const folder = mkdtempSync(path.join(tmpdir(), 'luck params ñ-'));
    try {
      writeFileSync(path.join(folder, 'a.sqlp'), '');
      writeFileSync(path.join(folder, 'a.yaml'), '');
      mkdirSync(path.join(folder, 'folder.sqlp'));
      assert.equal(await isParameterFile(path.join(folder, 'a.sqlp')), true);
      for (const refused of ['a.yaml', 'folder.sqlp', 'missing.sqlp']) {
        assert.equal(await isParameterFile(path.join(folder, refused)), false, refused);
      }
      assert.equal(await isParameterFile('a.sqlp'), false);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});
