import * as assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import * as path from 'node:path';

const root = path.resolve(__dirname, '..', '..', '..');
const wiki = path.join(root, 'docs', 'wiki');

function read(...parts: string[]): string {
  return readFileSync(path.join(root, ...parts), 'utf8');
}

/** The part of the address that GitHub gives to a heading. */
function toAnchor(heading: string): string {
  return heading.toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, '').replaceAll(' ', '-');
}

describe('manual', () => {
  const pages = readdirSync(wiki).filter((name) => name.endsWith('.md'));
  const inLanguage = (language: string) => pages.filter((name) => name.startsWith(`${language}-`));

  it('has every page in both languages, linked to each other and from the index', () => {
    assert.equal(inLanguage('EN').length, inLanguage('ES').length);
    for (const name of [...inLanguage('EN'), ...inLanguage('ES')]) {
      const other = /^\[(?:Home|Inicio)\]\(Home\.md\) · \[(?:English|Español)\]\(([^)]+)\)$/m.exec(read('docs', 'wiki', name))?.[1] ?? '';
      assert.ok(existsSync(path.join(wiki, other)), name);
      assert.ok(read('docs', 'wiki', other).includes(`](${name})`), `${name} and ${other}`);
      for (const index of ['Home.md', '_Sidebar.md']) {
        assert.ok(read('docs', 'wiki', index).includes(`](${name})`), `${name} in ${index}`);
      }
    }
  });

  it('can be read in the order of the index, and every page goes back to it', () => {
    for (const [language, home] of [['EN', 'Home'], ['ES', 'Inicio']] as const) {
      const order = [...read('docs', 'wiki', '_Sidebar.md').matchAll(/\]\(([\w-]+\.md)\)/g)]
        .map((match) => match[1] ?? '')
        .filter((name) => name.startsWith(`${language}-`));
      const titleOf = (name: string) => /^# (.+)$/m.exec(read('docs', 'wiki', name))?.[1] ?? '';
      order.forEach((name, index) => {
        const [previous, next] = [order[index - 1], order[index + 1]];
        const links = [
          ...(previous === undefined ? [] : [`[← ${titleOf(previous)}](${previous})`]),
          `[${home}](Home.md)`,
          ...(next === undefined ? [] : [`[${titleOf(next)} →](${next})`])
        ];
        assert.equal(read('docs', 'wiki', name).trimEnd().split('\n').at(-1), links.join(' · '), name);
      });
    }
  });

  it('has no broken link to a page, a heading, a file or an image', () => {
    const documents = [
      'README.md', 'CONTRIBUTING.md', 'SECURITY.md', 'SUPPORT.md', 'CHANGELOG.md', 'docs/DEVELOPMENT.md',
      ...pages.map((name) => `docs/wiki/${name}`)
    ];
    for (const name of documents) {
      for (const [, target = ''] of read(name).matchAll(/\]\((?!https?:)([^)\s]+)\)/g)) {
        const [file = '', anchor] = target.split('#');
        const linked = file === '' ? path.join(root, name) : path.resolve(root, path.dirname(name), file);
        assert.ok(existsSync(linked), `${name}: ${target}`);
        if (anchor !== undefined) {
          const headings = [...readFileSync(linked, 'utf8').matchAll(/^#+ (.+)$/gm)].map((match) => toAnchor(match[1] ?? ''));
          assert.ok(headings.includes(anchor), `${name}: ${target}`);
        }
      }
    }
  });

  it('names the commands, the keys and the settings that exist', () => {
    const manifest = JSON.parse(read('package.json')) as {
      contributes: {
        commands: { command: string }[];
        keybindings: { command: string; key: string }[];
        configuration: { properties: Record<string, unknown> };
      };
    };
    const { commands, keybindings, configuration } = manifest.contributes;
    for (const [language, texts, page] of [
      ['EN', 'package.nls.json', 'EN-Settings-and-shortcuts.md'], ['ES', 'package.nls.es.json', 'ES-Configuracion-y-atajos.md']
    ] as const) {
      const titles = JSON.parse(read(texts)) as Record<string, string>;
      const titleOf = (command: string) => `LUCK: ${titles[`command.${command.replace('luck.', '')}.title`] ?? ''}`;
      const known = commands.map(({ command }) => titleOf(command));
      const reference = read('docs', 'wiki', page);
      for (const title of known) {
        assert.ok(reference.includes(`**${title}**`), `${page}: ${title}`);
      }
      for (const { command, key } of keybindings) {
        const shown = key.replace('shift', 'Shift').replace(/f(\d+)$/, 'F$1');
        assert.ok(reference.includes(`| **${titleOf(command)}** | \`${shown}\` |`), `${page}: ${shown}`);
      }
      for (const setting of Object.keys(configuration.properties)) {
        assert.ok(reference.includes(`\`${setting}\``), `${page}: ${setting}`);
      }
      const view = `LUCK: ${titles['view.results.name'] ?? ''}`;
      for (const name of inLanguage(language)) {
        for (const [, title = ''] of read('docs', 'wiki', name).matchAll(/\*\*(LUCK: [^*]+)\*\*/g)) {
          assert.ok(known.includes(title) || title === view, `${name}: ${title}`);
        }
      }
    }
  });
});
