// Writes the pages of the wiki of GitHub in "dist/wiki". The links of the repository name the files;
// the ones of the wiki, only the pages. It publishes nothing.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../docs/wiki', import.meta.url));
const target = fileURLToPath(new URL('../dist/wiki', import.meta.url));

rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
const pages = readdirSync(source).filter((name) => name.endsWith('.md'));
for (const name of pages) {
  const text = readFileSync(path.join(source, name), 'utf8');
  writeFileSync(path.join(target, name), text.replace(/\]\(([\w-]+)\.md(#[^)]*)?\)/g, (...[, page, anchor = '']) => `](${page}${anchor})`));
}
cpSync(path.join(source, 'images'), path.join(target, 'images'), { recursive: true });
console.log(`${pages.length} pages in dist/wiki`);
