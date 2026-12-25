import type { StatementResult } from '../src/summary/runSummary';

/** A statement of a summary, with synthetic values. */
export function statement(values: Partial<StatementResult> = {}): StatementResult {
  return {
    number: 1, line: 1, status: 'executed', seconds: 0.01, rows: null, truncated: false, error: null, output: null, separator: null, columns: null, warnings: [],
    ...values
  };
}

/** The text of a summary, as LUCK writes it. */
export function summaryText(exitCode: number, statements: StatementResult[], extra: object = {}): string {
  return JSON.stringify({
    schemaVersion: 1, file: '/work/demo.sql', dsn: 'LUCK_DEMO',
    started: '2026-01-02T03:04:05', finished: '2026-01-02T03:04:06',
    exitCode, statements, ...extra
  });
}
