import * as assert from 'node:assert/strict';
import { interpretRun } from '../../src/summary/runOutcome';
import { parseSummary } from '../../src/summary/runSummary';

// Synthetic examples of the contract of the command line, version 1.0.1, copied as they are.
const success =
  '{"schemaVersion":1,"file":"/work/demo.sql","dsn":"LUCK_DEMO","started":"2026-01-02T03:04:05","finished":"2026-01-02T03:04:06","exitCode":0,"statements":[{"number":1,"line":2,"status":"executed","seconds":0.012,"rows":3,"error":null,"output":"/work/out/demo-01.csv","warnings":[]}]}';
const sqlError =
  '{"schemaVersion":1,"file":"/work/demo.sql","dsn":"LUCK_DEMO","started":"2026-01-02T03:04:05","finished":"2026-01-02T03:04:06","exitCode":1,"statements":[{"number":1,"line":1,"status":"executed","seconds":0.01,"rows":null,"error":null,"output":null,"warnings":[]},{"number":2,"line":4,"status":"failed","seconds":0.002,"rows":null,"error":"no such table: missing","output":null,"warnings":[]},{"number":3,"line":6,"status":"not-run","seconds":null,"rows":null,"error":null,"output":null,"warnings":[]}]}';
const noConnection =
  '{"schemaVersion":1,"file":"/work/demo.sql","dsn":"NO_SUCH_DSN","started":"2026-01-02T03:04:05","finished":"2026-01-02T03:04:05","exitCode":3,"statements":[]}';

describe('examples of the contract', () => {
  it('reads a run that succeeded', () => {
    const { kind, statements } = interpretRun(0, parseSummary(success));
    assert.equal(kind, 'completed');
    assert.equal(statements[0]?.rows, 3);
    assert.equal(statements[0].output, '/work/out/demo-01.csv');
  });

  it('finds the line of the statement that failed', () => {
    const { kind, statements } = interpretRun(1, parseSummary(sqlError));
    assert.equal(kind, 'statement-failed');
    assert.equal(statements.find(({ status }) => status === 'failed')?.line, 4);
    assert.equal(statements[2]?.status, 'not-run');
  });

  it('reads a run without connection', () => {
    assert.deepEqual(interpretRun(3, parseSummary(noConnection)), { kind: 'not-connected', statements: [] });
  });
});
