import * as assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';

const root = path.resolve(__dirname, '..', '..', '..', '..');

/** Everything that the package can hold, with "/" on every system. */
const allowedFiles = [
  /^\.vsixmanifest$/,
  /^package\.json$/,
  /^package\.nls(\.es)?\.json$/,
  /^readme\.md$/i,
  /^(changelog|support)\.md$/i,
  /^license(\.txt)?$/i,
  /^media\/parametersView\.js$/,
  /^images\/(icon|parameters|results)\.png$/,
  /^l10n\/bundle\.l10n(\.es)?\.json$/,
  /^out\/src\/([a-z]+\/)?[A-Za-z]+\.js$/
];

describe('installed package', () => {
  const extension = vscode.extensions.getExtension('JulianDLondono.luck-vscode');
  const folder = extension?.extensionPath ?? '';
  const files = (folder === '' ? [] : readdirSync(folder, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(folder, path.join(entry.parentPath, entry.name)).replaceAll(path.sep, '/'));

  it('is the installed copy and not the one of the repository', () => {
    assert.ok(extension);
    assert.ok(path.relative(root, folder).startsWith('..') || path.isAbsolute(path.relative(root, folder)));
  });

  it('has every compiled source and nothing else', () => {
    assert.deepEqual(files.filter((file) => !allowedFiles.some((allowed) => allowed.test(file))), []);
    const sources = readdirSync(path.join(root, 'src'), { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.ts'))
      .map((file) => `out/src/${file.replaceAll(path.sep, '/').replace(/\.ts$/, '.js')}`);
    assert.deepEqual(files.filter((file) => file.startsWith('out/')).sort(), sources.sort());
    assert.ok(files.some((file) => /^license/i.test(file)), 'license');
    for (const needed of ['images/icon.png', 'images/parameters.png', 'images/results.png', 'media/parametersView.js', 'package.json', 'package.nls.json', 'package.nls.es.json', 'l10n/bundle.l10n.es.json']) {
      assert.ok(files.includes(needed), needed);
    }
  });

  it('has no path of the computer that built it', () => {
    const paths = [root, homedir()].flatMap((value) => [value, value.replaceAll('\\', '/'), value.replaceAll('\\', '\\\\')]);
    // `.vsixmanifest` and the metadata of `package.json` are also read.
    for (const file of files) {
      const text = readFileSync(path.join(folder, file), 'utf8').toLowerCase();
      for (const value of paths) {
        // VS Code adds the place of the installation to the metadata of the installed copy only.
        const found = text.includes(value.toLowerCase()) && !(file === 'package.json' && text.includes('"__metadata"'));
        assert.equal(found, false, file);
      }
    }
  });

  it('activates with a command and registers every one', async () => {
    assert.ok(extension);
    assert.equal(extension.isActive, false);
    await vscode.commands.executeCommand('luck.showLog');
    assert.equal(extension.isActive, true);
    const manifest = extension.packageJSON as { contributes: { commands: { command: string }[] } };
    const registered = await vscode.commands.getCommands(true);
    for (const { command } of manifest.contributes.commands) {
      assert.ok(registered.includes(command), command);
    }
  });
});
