import * as assert from 'node:assert/strict';
import { parseSnippetList } from '../../src/summary/snippetList';

describe('templates and assistants', () => {
  const list = { schemaVersion: 1, templates: [{ name: 'Año', text: 'a\nb' }], assistants: [{ name: 'Count', kind: 'query', text: 'x', later: 1 }] };

  it('are read in their order, also when a list is empty', () => {
    assert.deepEqual(parseSnippetList(JSON.stringify(list)), {
      templates: [{ name: 'Año', text: 'a\nb' }], assistants: [{ name: 'Count', kind: 'query', text: 'x' }]
    });
    assert.deepEqual(parseSnippetList('{"schemaVersion":1,"templates":[],"assistants":[]}'), { templates: [], assistants: [] });
  });

  it('are unknown with another answer', () => {
    for (const values of [{ schemaVersion: 2 }, { templates: null }, { templates: [{ name: 'x' }] }, { assistants: [{ name: 'x', text: 'y' }] }]) {
      assert.equal(parseSnippetList(JSON.stringify({ ...list, ...values })), undefined, JSON.stringify(values));
    }
    assert.equal(parseSnippetList('usage'), undefined);
  });
});
