import type { CliExit, CliInvocation, CliProcess, CliRunner } from '../src/cli/cliRunner';

/** A simulated command line: it records every start and never creates a process. */
export class FakeRunner implements CliRunner {
  readonly invocations: CliInvocation[] = [];

  constructor(private readonly exit: { code?: number | null; stdout?: string } | Error = {}) {}

  start(invocation: CliInvocation): CliProcess {
    this.invocations.push(invocation);
    return { finished: this.finish(), interrupt: () => undefined, terminate: () => undefined };
  }

  private async finish(): Promise<CliExit> {
    if (this.exit instanceof Error) {
      return Promise.reject(this.exit);
    }
    return Promise.resolve({
      code: this.exit.code === undefined ? 0 : this.exit.code,
      signal: null,
      stdout: Buffer.from(this.exit.stdout ?? ''),
      stderr: Buffer.alloc(0),
      timedOut: false
    });
  }
}
