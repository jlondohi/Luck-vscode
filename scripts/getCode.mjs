// Downloads the VS Code of the extension tests to ".vscode-test", from its official site, and checks
// its hash. The tests never download it by themselves. LUCK_TEST_CODE_VERSION names another version.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const version = process.env.LUCK_TEST_CODE_VERSION ?? '1.151.1';
assert.match(version, /^\d+\.\d+\.\d+$/, 'The version must be like 1.151.1');
const isWindows = process.platform === 'win32';
const platform = isWindows ? 'win32-x64-archive' : 'linux-x64';
const root = fileURLToPath(new URL('..', import.meta.url));
const folder = path.join(root, '.vscode-test', `vscode-${platform}-${version}`);

if (existsSync(path.join(folder, isWindows ? 'Code.exe' : 'code'))) {
  console.log(`VS Code ${version} is already in .vscode-test`);
} else {
  const answer = await fetch(`https://update.code.visualstudio.com/api/versions/${version}/${platform}/stable`);
  assert.ok(answer.ok, `VS Code ${version} was not found: ${answer.status}`);
  const { url, sha256hash } = await answer.json();
  assert.equal(new URL(url).protocol, 'https:');
  const file = await fetch(url);
  assert.ok(file.ok, `The download failed: ${file.status}`);
  const bytes = Buffer.from(await file.arrayBuffer());
  assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256hash, 'The hash of the file is not the official one');

  mkdirSync(folder, { recursive: true });
  const archive = path.join(folder, 'archive.tmp');
  writeFileSync(archive, bytes);
  // The tar of Windows also reads zip files; the one of Linux has the program inside a folder.
  const tar = isWindows ? path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe') : 'tar';
  const result = spawnSync(tar, ['-xf', archive, '-C', folder, ...(isWindows ? [] : ['--strip-components=1'])], { stdio: 'inherit', shell: false });
  rmSync(archive);
  if (result.status !== 0) {
    rmSync(folder, { recursive: true, force: true });
    assert.fail('The file could not be extracted');
  }
  console.log(`VS Code ${version} is ready in .vscode-test`);
}
