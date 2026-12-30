import * as assert from 'node:assert/strict';
import { parseStatementList, statementAt } from '../../src/summary/statementList';

// Written by LUCK, contract 1.6.0, for this file:
// select 1 as a;
//
// -- comment
// delete from t; select 2;
const answer = JSON.stringify({
  schemaVersion: 1, file: 'r.sql', sha256: '15660e5601fb43d12b4739b9cc720accf79f42a0a5daf4dab7b9592a3cdaafce', dsn: 'LUCK_DEMO',
  review: { askFindings: true, confirmChanges: false, dataSourceName: null },
  statements: [
    { number: 1, rangeStart: { line: 1, column: 1 }, rangeEnd: { line: 1, column: 14 }, textStart: { line: 1, column: 1 }, findings: [], changesData: false },
    { number: 2, rangeStart: { line: 1, column: 15 }, rangeEnd: { line: 4, column: 14 }, textStart: { line: 4, column: 1 }, findings: [{ rule: 'dml-without-where', risky: true }], changesData: true },
    { number: 3, rangeStart: { line: 4, column: 15 }, rangeEnd: { line: 4, column: 24 }, textStart: { line: 4, column: 16 }, findings: [], changesData: false }
  ]
});

describe('list of statements', () => {
  it('chooses the statement of the cursor, as the window of LUCK', () => {
    const list = parseStatementList(answer);
    assert.ok(list);
    assert.deepEqual(list.statements[1]?.findings, ['dml-without-where']);
    const cases: [number, number, number | undefined][] = [
      [1, 1, 1], [1, 14, 1], [1, 15, 2], [2, 1, 2], [3, 5, 2], [4, 14, 2], [4, 15, 3], [4, 24, 3], [4, 25, undefined], [5, 1, undefined]
    ];
    for (const [line, column, expected] of cases) {
      assert.equal(statementAt(list, { line, column })?.number, expected, `${line}:${column}`);
    }
  });

  it('refuses another layout', () => {
    const wrong = [
      '', '[]', answer.replace('"schemaVersion":1', '"schemaVersion":2'), answer.replace('15660e', 'xyz'),
      answer.replace('"line":1', '"line":0'), answer.replace('"changesData":true', '"changesData":1'), answer.replace('"review"', '"other"')
    ];
    for (const text of wrong) {
      assert.equal(parseStatementList(text), undefined);
    }
  });
});
