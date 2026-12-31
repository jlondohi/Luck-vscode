import { readFileSync, writeFileSync } from 'node:fs';
import type { CliExit, CliInvocation, CliProcess, CliRunner, WindowInvocation, WindowStart } from '../../src/cli/cliRunner';
import type { ListedStatement } from '../../src/summary/statementList';
import { statement, summaryText } from '../fixtures';

const help = '--silent --path --dsn --summary --params-file --output --format --limit --stop-on-stdin --list-params --list-statements --statements --expect-sha256 --list-dsn --version --protect-formulas --list-snippets --new-tab-from-stdin';

/** The value of an option in the arguments of a run. */
export function valueOf(args: readonly string[], option: string): string {
  return args[args.indexOf(option) + 1] ?? '';
}

/** The hash that it gives for any file. */
export const fileHash = 'ab'.repeat(32);

/** A statement that takes one whole line. */
export function listed(number: number, line: number, values: Partial<ListedStatement> = {}): ListedStatement {
  return {
    number, rangeStart: { line, column: 1 }, rangeEnd: { line, column: 100 }, textStart: { line, column: 1 },
    findings: [], changesData: false, ...values
  };
}

/** A simulated LUCK: it answers the probe, and each run waits until the test ends it. */
export class SimulatedLuck implements CliRunner {
  readonly runs: CliInvocation[] = [];
  readonly calls: string[] = [];
  /** The windows that it was asked to open, and what happens with them. */
  readonly windows: WindowInvocation[] = [];
  onOpen: () => Promise<WindowStart> = () => Promise.resolve({ isOpen: true });
  /** A driver that does not answer: only the forced end works. */
  ignoresInterrupt = false;
  help = help;
  /** The version that it tells, when its help has the option. */
  version = '{"schemaVersion": 1, "luck": "1.4.0", "contract": "1.7.0"}';
  /** The parameters that it finds in any file. */
  parameters: string[] = [];
  /** The templates and the assistants of the person. */
  snippets: object = {
    schemaVersion: 1,
    templates: [{ name: 'Row number', text: 'ROW_NUMBER() OVER (\n  ORDER BY {VAR})' }, { name: 'Drop', text: 'DROP TABLE {TABLE_NAME};' }],
    assistants: [
      { name: 'Count', kind: 'query', text: 'SELECT COUNT(*) FROM {table}' },
      { name: 'Count by {input}', kind: 'query', text: 'SELECT {input}, COUNT(1) FROM {table} GROUP BY 1' },
      { name: 'Explain', kind: 'explain', text: '{query}' }
    ]
  };
  /** What it finds in any file, and what its window would ask. */
  statements: ListedStatement[] = [listed(1, 1)];
  hash = fileHash;
  review = { askFindings: true, confirmChanges: false, dataSourceName: null as string | null };
  /** How many times it was asked for the parameters. */
  lists = 0;
  onRun: (args: readonly string[], end: (code: number | null) => void) => void = (args, end) => {
    writeFileSync(valueOf(args, '--summary'), summaryText(0, [statement()]));
    end(0);
  };

  /** Sees every start, before it is answered. */
  onStart: (args: readonly string[]) => void = () => undefined;

  start(invocation: CliInvocation): CliProcess {
    this.onStart(invocation.args);
    let resolve: (exit: CliExit) => void = () => undefined;
    const finished = new Promise<CliExit>((settle) => {
      resolve = settle;
    });
    const end = (code: number | null, stdout = ''): void => {
      resolve({ code, signal: null, stdout: Buffer.from(stdout), stderr: Buffer.alloc(0), timedOut: false });
    };
    if (invocation.args[0] === '--help') {
      end(0, this.help);
    } else if (invocation.args[0] === '--version') {
      end(0, this.version);
    } else if (invocation.args[0] === '--list-snippets') {
      end(0, JSON.stringify(this.snippets));
    } else if (invocation.args[0] === '--list-dsn') {
      end(0, 'LUCK_DEMO\tSimulated\nLUCK_OTHER\tSimulated\n');
    } else if (invocation.args[0] === '--list-params') {
      this.lists += 1;
      end(0, this.listParameters(invocation.args));
    } else if (invocation.args[0] === '--list-statements') {
      const statements = this.statements.map((item) => ({ ...item, findings: item.findings.map((rule) => ({ rule, risky: true })) }));
      end(0, JSON.stringify({ schemaVersion: 1, sha256: this.hash, review: this.review, statements }));
    } else {
      this.runs.push(invocation);
      this.onRun(invocation.args, end);
    }
    const stop = (name: string) => () => {
      this.calls.push(name);
      if (name !== 'interrupt' || !this.ignoresInterrupt) {
        end(null);
      }
    };
    return { finished, interrupt: stop('interrupt'), terminate: stop('terminate') };
  }

  open(invocation: WindowInvocation): Promise<WindowStart> {
    this.windows.push(invocation);
    return this.onOpen();
  }

  /** Answers as LUCK: a value that starts with "bad" does not fit, and "x=1" has a default. */
  private listParameters(args: readonly string[]): string {
    const file = args.includes('--params-file') ? valueOf(args, '--params-file') : undefined;
    const values = file === undefined ? {} : (JSON.parse(readFileSync(file, 'utf8')) as Record<string, string>);
    return JSON.stringify({
      schemaVersion: 1,
      parameters: this.parameters.map((key) => {
        const given = values[key] === '' ? undefined : values[key];
        const defaultValue = /=(.*)\}$/.exec(key)?.[1] ?? null;
        const value = given ?? defaultValue;
        return {
          key, name: key, type: null, default: defaultValue, value, missing: value === null,
          origin: given !== undefined ? 'file' : defaultValue === null ? null : 'default',
          problem: value?.startsWith('bad') === true ? 'does not fit' : null
        };
      })
    });
  }
}
