/** A program to start: the arguments are always separate and never go through a shell. */
export interface CliInvocation {
  readonly executable: string;
  readonly args: readonly string[];
}

/** How a program ended. */
export interface CliExit {
  readonly code: number | null;
  readonly signal: NodeJS.Signals | null;
}

/** Boundary with the public command line of LUCK; the tests replace it. */
export interface CliRunner {
  run(invocation: CliInvocation): Promise<CliExit>;
}
