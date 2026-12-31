import * as assert from 'node:assert/strict';
import { fillAssistant, parseSnippetList, wordAt } from '../../src/summary/snippetList';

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

  it('take the word of the cursor as the window of LUCK', () => {
    const line = 'select * from sales.orders;select 1';
    for (const character of [14, 17, 26]) {
      assert.equal(wordAt(line, character), 'sales.orders', character.toString());
    }
    assert.equal(wordAt(line, 27), 'select');
    assert.equal(wordAt(line, 0), 'select');
    assert.equal(wordAt('from (`a b`.c)', 6), '(`a');
    assert.equal(wordAt('a  b', 2), '');
    assert.equal(wordAt('\tsales', 3), 'sales');
    assert.equal(wordAt('', 0), '');
  });

  it('put the values in the text without reading them again', () => {
    assert.equal(fillAssistant('{table} {table} {input} {query}', { table: "a$&{query}", query: 'select {x}' }), 'a$&{query} a$&{query} {input} select {x}');
  });
});
