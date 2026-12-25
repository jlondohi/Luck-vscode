import * as assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import * as path from 'node:path';

const root = path.resolve(__dirname, '..', '..', '..');

function readJson(name: string): Record<string, unknown> {
  return JSON.parse(readFileSync(path.join(root, name), 'utf8')) as Record<string, unknown>;
}

describe('extension manifest', () => {
  const manifestText = readFileSync(path.join(root, 'package.json'), 'utf8');
  const english = readJson('package.nls.json');
  const spanish = readJson('package.nls.es.json');

  it('has a text for every placeholder', () => {
    const keys = [...manifestText.matchAll(/"%([^%"]+)%"/g)].map((match) => match[1] ?? '');
    assert.ok(keys.length > 0);
    assert.deepEqual([...new Set(keys)].sort(), Object.keys(english).sort());
  });

  it('is translated to Spanish completely', () => {
    assert.deepEqual(Object.keys(spanish).sort(), Object.keys(english).sort());
  });

  it('translates every message of the code', () => {
    const messages = readdirSync(path.join(root, 'src'), { recursive: true, encoding: 'utf8' })
      .filter((name) => name.endsWith('.ts'))
      .flatMap((name) => [...readFileSync(path.join(root, 'src', name), 'utf8').matchAll(/l10n\.t\(\s*'([^']+)'/g)])
      .map((match) => match[1] ?? '');
    assert.ok(messages.length > 0);
    assert.deepEqual(Object.keys(readJson('l10n/bundle.l10n.es.json')).sort(), [...new Set(messages)].sort());
  });

  it('lets only the user choose the program and its variables', () => {
    const { contributes } = readJson('package.json') as {
      contributes: { configuration: { properties: Record<string, { scope: string }> } };
    };
    const { properties } = contributes.configuration;
    assert.equal(properties['luck.executablePath']?.scope, 'machine');
    assert.equal(properties['luck.environmentVariables']?.scope, 'machine');
    assert.equal(properties['luck.maxRows']?.scope, 'machine');
  });

  it('runs a file with F10 only from its editor, and never while debugging', () => {
    const { contributes } = readJson('package.json') as {
      contributes: { keybindings: { command: string; key: string; when: string }[] };
    };
    const [binding, ...others] = contributes.keybindings;
    assert.equal(others.length, 0);
    assert.deepEqual([binding?.command, binding?.key], ['luck.runFile', 'f10']);
    for (const condition of ['editorTextFocus', '!inDebugMode', 'isWorkspaceTrusted', 'resourceScheme == file', '.sql$/i']) {
      assert.ok(binding?.when.includes(condition), condition);
    }
  });

  it('activates by itself only to show the data source of a SQL file', () => {
    assert.deepEqual(readJson('package.json')['activationEvents'], ['onLanguage:sql']);
  });
});
