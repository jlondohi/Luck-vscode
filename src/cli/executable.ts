import { stat } from 'node:fs/promises';
import * as path from 'node:path';
import { probeArguments } from './cliArguments';
import { decodeConsole, hasRequiredOptions } from './cliOutput';
import type { CliRunner } from './cliRunner';

export type ExecutableProblem = 'not-set' | 'not-absolute' | 'not-found' | 'not-started' | 'not-supported';

const probeTimeoutMs = 60_000;

/** Checks that a path is a command line of LUCK with the options that the extension needs. */
export async function checkExecutable(executable: string, runner: CliRunner): Promise<ExecutableProblem | undefined> {
  if (executable === '') {
    return 'not-set';
  }
  if (!path.isAbsolute(executable)) {
    return 'not-absolute';
  }
  try {
    if (!(await stat(executable)).isFile()) {
      return 'not-found';
    }
  } catch {
    return 'not-found';
  }
  try {
    const exit = await runner.start({
      executable,
      args: probeArguments,
      cwd: path.dirname(executable),
      timeoutMs: probeTimeoutMs
    }).finished;
    return exit.code === 0 && hasRequiredOptions(decodeConsole(exit.stdout)) ? undefined : 'not-supported';
  } catch {
    return 'not-started';
  }
}
