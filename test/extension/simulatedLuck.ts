import { readFileSync, writeFileSync } from 'node:fs';
import type { CliExit, CliInvocation, CliProcess, CliRunner } from '../../src/cli/cliRunner';
import { statement, summaryText } from '../fixtures';

const help = '--silent --path --dsn --summary --params-file --output --format --limit --stop-on-stdin --list-params --list-dsn';

/** The value of an option in the arguments of a run. */
export function valueOf(args: readonly string[], option: string): string {
  return args[args.indexOf(option) + 1] ?? '';
}

/** A simulated LUCK: it answers the probe, and each run waits until the test ends it. */
export class SimulatedLuck implements CliRunner {
  readonly runs: CliInvocation[] = [];
  readonly calls: string[] = [];
  /** A driver that does not answer: only the forced end works. */
  ignoresInterrupt = false;
  help = help;
  /** The parameters that it finds in any file. */
  parameters: string[] = [];
  /** How many times it was asked for them. */
  lists = 0;
  onRun: (args: readonly string[], end: (code: number | null) => void) => void = (args, end) => {
    writeFileSync(valueOf(args, '--summary'), summaryText(0, [statement()]));
    end(0);
  };

  start(invocation: CliInvocation): CliProcess {
    let resolve: (exit: CliExit) => void = () => undefined;
    const finished = new Promise<CliExit>((settle) => {
      resolve = settle;
    });
    const end = (code: number | null, stdout = ''): void => {
      resolve({ code, signal: null, stdout: Buffer.from(stdout), stderr: Buffer.alloc(0), timedOut: false });
    };
    if (invocation.args[0] === '--help') {
      end(0, this.help);
    } else if (invocation.args[0] === '--list-dsn') {
      end(0, 'LUCK_DEMO\tSimulated\nLUCK_OTHER\tSimulated\n');
    } else if (invocation.args[0] === '--list-params') {
      this.lists += 1;
      end(0, this.listParameters(invocation.args));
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
