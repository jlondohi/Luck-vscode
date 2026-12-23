import * as assert from 'node:assert/strict';
import * as vscode from 'vscode';

describe('activation', () => {
  it('starts with a command and registers what the manifest declares', async () => {
    const extension = vscode.extensions.getExtension('local-development.luck-vscode');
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
