import { writeFileSync } from 'node:fs';
import type { CliExit, CliInvocation, CliProcess, CliRunner } from '../../src/cli/cliRunner';
import { statement, summaryText } from '../fixtures';

const help = '--silent --path --dsn --summary --params-file --output --format --limit --stop-on-stdin --list-dsn';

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
}
