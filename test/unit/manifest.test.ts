import * as assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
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
    const sorted = [...new Set(messages)].sort();
    assert.deepEqual(Object.keys(readJson('l10n/bundle.l10n.es.json')).sort(), sorted);
    // The English one is the base for other languages: each text is its own key.
    const base = readJson('l10n/bundle.l10n.json');
    assert.deepEqual(Object.keys(base).sort(), sorted);
    assert.ok(Object.entries(base).every(([key, text]) => key === text));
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

  it('has the keys of LUCK, only in the editor of the file and never while debugging', () => {
    const { contributes } = readJson('package.json') as {
      contributes: { keybindings: { command: string; key: string; when: string }[] };
    };
    const { keybindings } = contributes;
    assert.deepEqual(keybindings.map(({ command, key }) => [command, key]), [
      ['luck.runFile', 'f10'], ['luck.runStatement', 'f9'], ['luck.saveQuery', 'f5'], ['luck.saveQueryAs', 'shift+f5']
    ]);
    for (const condition of ['editorTextFocus', '!inDebugMode', 'isWorkspaceTrusted', 'resourceScheme == file', '.sql$/i']) {
      assert.ok(keybindings.every(({ when }) => when.includes(condition)), condition);
    }
  });

  it('has a menu of LUCK, only for a .sql file of a trusted workspace', () => {
    const { contributes } = readJson('package.json') as {
      contributes: {
        commands: { command: string }[];
        submenus: { id: string }[];
        menus: Record<string, { command?: string; submenu?: string; when?: string }[]>;
      };
    };
    const { commands, submenus, menus } = contributes;
    assert.deepEqual(submenus.map(({ id }) => id), ['luck.menu']);
    const items = menus['luck.menu'] ?? [];
    assert.ok(items.length > 0);
    assert.ok(items.every((item) => commands.some(({ command }) => command === item.command)));
    const shown = menus['editor/context']?.find(({ submenu }) => submenu === 'luck.menu');
    for (const condition of ['isWorkspaceTrusted', 'resourceScheme == file', '.sql$/i']) {
      assert.ok(shown?.when?.includes(condition), condition);
    }
  });

  it('guides the first use with commands and images that exist', () => {
    const { contributes } = readJson('package.json') as {
      contributes: {
        commands: { command: string }[];
        views: Record<string, { id: string }[]>;
        walkthroughs: { steps: { id: string; media: { image: string } }[] }[];
      };
    };
    const known = [
      ...contributes.commands.map(({ command }) => command),
      ...Object.values(contributes.views).flat().map(({ id }) => `${id}.focus`),
      'workbench.action.files.openFile'
    ];
    const steps = contributes.walkthroughs.flatMap((walkthrough) => walkthrough.steps);
    assert.equal(steps.length, 5);
    for (const { id, media } of steps) {
      assert.ok(existsSync(path.join(root, media.image)), media.image);
      for (const texts of [english, spanish]) {
        const links = [...String(texts[`walkthrough.${id}.description`]).matchAll(/\]\((?:command:)?([^)]+)\)/g)].map((match) => match[1] ?? '');
        assert.equal(links.length, 1);
        assert.ok(links.every((link) => link === 'https://github.com/jlondohi/Luck/releases' || known.includes(link)), links.join());
      }
    }
  });

  it('has the version of the last changes', () => {
    const [, latest] = /^## (\S+)/m.exec(readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8')) ?? [];
    assert.equal(readJson('package.json')['version'], latest);
  });

  it('activates by itself only to show the data source of a SQL file', () => {
    assert.deepEqual(readJson('package.json')['activationEvents'], ['onLanguage:sql']);
  });
});
