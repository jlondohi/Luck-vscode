import * as assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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

  it('never activates by itself', () => {
    assert.deepEqual(readJson('package.json')['activationEvents'], []);
  });
});
