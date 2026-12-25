import * as assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { interpretRun } from '../../src/summary/runOutcome';
import { parseSummary, readSummary } from '../../src/summary/runSummary';
import { statement, summaryText } from '../fixtures';

const executed = statement();
const failed = statement({ number: 2, line: 4, status: 'failed', error: 'no such table: missing' });

describe('parseSummary', () => {
  it('reads every field and ignores new ones', () => {
    const full = statement({ rows: 3, output: '/out/demo-01.csv', warnings: [{ column: 'id', textNumber: 'not-finite' }] });
    const reading = parseSummary(summaryText(1, [full, failed], { added: true }));
    assert.deepEqual(reading, { state: 'valid', summary: { exitCode: 1, statements: [full, failed] } });
  });

  it('reads a partial result, and a summary from before the limit of rows', () => {
    const partial = statement({ rows: 3, truncated: true });
    const text = summaryText(0, [partial]);
    const read = (value: string) => {
      const reading = parseSummary(value);
      return reading.state === 'valid' ? reading.summary.statements[0]?.truncated : reading.state;
    };
    assert.equal(read(text), true);
    assert.equal(read(text.replace('"truncated":true,', '')), false);
    assert.equal(read(text.replace('"truncated":true', '"truncated":"yes"')), 'corrupt');
  });

  it('reads the description of a saved file, and a summary without it', () => {
    const described = statement({ separator: ';', columns: [{ name: 'id', numeric: true }] });
    const text = summaryText(0, [described]);
    assert.deepEqual(parseSummary(text), { state: 'valid', summary: { exitCode: 0, statements: [described] } });
    const older = parseSummary(text.replace(/"separator":.*?\],/, ''));
    assert.deepEqual(older, { state: 'valid', summary: { exitCode: 0, statements: [statement()] } });
  });

  it('refuses another schema', () => {
    assert.equal(parseSummary(summaryText(0, [], { schemaVersion: 2 })).state, 'unsupported');
  });

  const corrupt: Record<string, string> = {
    empty: '',
    truncated: summaryText(0, [executed]).slice(0, -5),
    'not an object': '[]',
    'without statements': '{"schemaVersion":1,"exitCode":0}',
    'unknown status': summaryText(0, [executed]).replace('executed', 'other'),
    'line zero': summaryText(0, [statement({ line: 0 })]),
    'fractional line': summaryText(0, [statement({ line: 1.5 })]),
    'error that is not text': summaryText(0, [executed]).replace('"error":null', '"error":5')
  };
  for (const [name, text] of Object.entries(corrupt)) {
    it(`refuses a summary: ${name}`, () => {
      assert.equal(parseSummary(text).state, 'corrupt');
    });
  }
});

describe('readSummary', () => {
  let folder = '';
  before(() => {
    folder = mkdtempSync(path.join(tmpdir(), 'luck summary ñ '));
  });
  after(() => {
    rmSync(folder, { recursive: true });
  });

  it('tells a missing file from a corrupt one', async () => {
    const file = path.join(folder, 'summary.json');
    assert.equal((await readSummary(file)).state, 'missing');
    writeFileSync(file, Buffer.from([0xff, 0xfe, 0x7b]));
    assert.equal((await readSummary(file)).state, 'corrupt');
    writeFileSync(file, summaryText(0, [executed]));
    assert.equal((await readSummary(file)).state, 'valid');
  });
});

describe('interpretRun', () => {
  const read = (code: number, statements = [executed]) => parseSummary(summaryText(code, statements));

  it('follows the exit codes of the contract', () => {
    assert.equal(interpretRun(0, read(0)).kind, 'completed');
    assert.equal(interpretRun(1, read(1, [executed, failed])).kind, 'statement-failed');
    assert.equal(interpretRun(2, read(2, [])).kind, 'refused');
    assert.equal(interpretRun(3, read(3, [])).kind, 'not-connected');
    assert.equal(interpretRun(4, read(4, [statement({ status: 'assertion-failed' })])).kind, 'assertion-failed');
    assert.equal(interpretRun(130, read(130, [statement({ status: 'stopped', error: 'cancelled' })])).kind, 'cancelled');
    // Stopped between two statements: none has the status `stopped`.
    assert.equal(interpretRun(130, read(130, [executed, statement({ status: 'not-run' })])).kind, 'cancelled');
  });

  it('accepts a missing summary only when the arguments were refused', () => {
    assert.equal(interpretRun(2, { state: 'missing' }).kind, 'refused');
    for (const code of [0, 1, 3, 130, null]) {
      assert.equal(interpretRun(code, { state: 'missing' }).kind, 'unknown');
    }
    assert.equal(interpretRun(0, { state: 'corrupt' }).kind, 'unknown');
    assert.equal(interpretRun(2, { state: 'unsupported' }).kind, 'unknown');
  });

  it('does not trust a summary that contradicts the process', () => {
    const outcome = interpretRun(1, read(130));
    assert.equal(outcome.kind, 'unknown');
    assert.equal(outcome.statements.length, 1);
    assert.equal(interpretRun(0, read(0, [executed, failed])).kind, 'unknown');
    assert.equal(interpretRun(0, read(0, [])).kind, 'unknown');
    for (const code of [2, 3]) {
      assert.equal(interpretRun(code, read(code)).kind, 'unknown');
    }
    assert.equal(interpretRun(9, read(9)).kind, 'unknown');
    assert.equal(interpretRun(null, read(0)).kind, 'unknown');
  });
});
