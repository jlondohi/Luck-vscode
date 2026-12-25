import type { StatementResult, SummaryReading } from './runSummary';

/**
 * How a run ended. `unknown` means that LUCK did not confirm what it executed, so
 * statements may have run.
 */
export type OutcomeKind =
  | 'completed'
  | 'statement-failed'
  | 'assertion-failed'
  | 'refused'
  | 'not-connected'
  | 'cancelled'
  | 'unknown';

export interface RunOutcome {
  readonly kind: OutcomeKind;
  readonly statements: readonly StatementResult[];
}

const kindOfCode: ReadonlyMap<number, OutcomeKind> = new Map([
  [0, 'completed'],
  [1, 'statement-failed'],
  [2, 'refused'],
  [3, 'not-connected'],
  [4, 'assertion-failed'],
  [130, 'cancelled']
]);

/** Decides how a run ended from the exit code of the process and its summary. */
export function interpretRun(code: number | null, reading: SummaryReading): RunOutcome {
  if (reading.state !== 'valid') {
    // The command line refuses bad arguments before it writes a summary; nothing ran.
    return { kind: code === 2 && reading.state === 'missing' ? 'refused' : 'unknown', statements: [] };
  }
  const { exitCode, statements } = reading.summary;
  const kind = code === null || code !== exitCode ? undefined : kindOfCode.get(code);
  const confirmed =
    kind !== undefined &&
    // Both messages say that nothing was executed, so the summary must agree.
    ((kind !== 'refused' && kind !== 'not-connected') || statements.every(({ status }) => status === 'not-run')) &&
    (kind !== 'completed' || (statements.length > 0 && statements.every(({ status }) => status === 'executed'))) &&
    (kind !== 'statement-failed' || statements.some(({ status }) => status === 'failed')) &&
    (kind !== 'assertion-failed' || statements.some(({ status }) => status === 'assertion-failed'));
  return { kind: confirmed ? kind : 'unknown', statements };
}
