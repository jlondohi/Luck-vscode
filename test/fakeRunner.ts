import type { CliExit, CliInvocation, CliProcess, CliRunner, WindowInvocation, WindowStart } from '../src/cli/cliRunner';

/** A simulated command line: it records every start and never creates a process. */
export class FakeRunner implements CliRunner {
  readonly invocations: CliInvocation[] = [];
  readonly windows: WindowInvocation[] = [];

  /** `answers` has another output for the calls whose first argument is its key. */
  constructor(
    private readonly exit: { code?: number | null; stdout?: string } | Error = {},
    private readonly answers: Readonly<Record<string, string>> = {}
  ) {}

  start(invocation: CliInvocation): CliProcess {
    this.invocations.push(invocation);
    return { finished: this.finish(invocation.args[0] ?? ''), interrupt: () => undefined, terminate: () => undefined };
  }

  open(invocation: WindowInvocation): Promise<WindowStart> {
    this.windows.push(invocation);
    return Promise.resolve({ isOpen: true });
  }

  private async finish(option: string): Promise<CliExit> {
    if (this.exit instanceof Error) {
      return Promise.reject(this.exit);
    }
    return Promise.resolve({
      code: this.exit.code === undefined ? 0 : this.exit.code,
      signal: null,
      stdout: Buffer.from(this.answers[option] ?? this.exit.stdout ?? ''),
      stderr: Buffer.alloc(0),
      timedOut: false
    });
  }
}
