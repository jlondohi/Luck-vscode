import { realpath, stat } from 'node:fs/promises';
import * as path from 'node:path';
import { parseProgramVersion, type ProgramVersion } from '../summary/programVersion';
import { probeArguments, versionArguments } from './cliArguments';
import {
  decodeConsole, hasLimitOption, hasNewTabOption, hasParameterOption, hasProtectOption, hasRequiredOptions, hasSnippetOption,
  hasStatementOptions, hasStopOption, hasVersionOption
} from './cliOutput';
import type { CliExit, CliRunner } from './cliRunner';

/** Problems found without starting the program. */
export type LocationProblem = 'not-set' | 'not-absolute' | 'not-luck' | 'not-found' | 'in-workspace';
/** Problems found by starting it. */
export type ProbeProblem = 'not-started' | 'not-supported' | 'other-contract';
export type ExecutableProblem = LocationProblem | ProbeProblem;

/** Options that only the newer versions of LUCK have. */
export interface ProgramFeatures {
  /** Whether it can limit the rows that it saves. */
  readonly canLimit: boolean;
  /** Whether it can be asked to stop through its standard input. */
  readonly canStop: boolean;
  /** Whether it can list the parameters of a file. */
  readonly canListParameters: boolean;
  /** Whether it can list and review the statements of a file, and run only some. */
  readonly canChooseStatements: boolean;
  /** Whether it can protect the texts of a CSV that a spreadsheet would run as a formula. */
  readonly canProtectFormulas: boolean;
  /** Whether its contract describes how to open files in its window. */
  readonly canOpenFiles: boolean;
  /** Whether it can list the templates and the assistants of the person. */
  readonly canListSnippets: boolean;
  /** Whether it can open a text in a new tab of its window. */
  readonly canOpenText: boolean;
}

/** What a program tells about itself. */
export interface ProgramProbe {
  readonly problem: ProbeProblem | undefined;
  readonly features: ProgramFeatures;
  /** Without it, the program is older than the option, or its answer is not the agreed one. */
  readonly version: ProgramVersion | undefined;
}

/** The contract that this version of the extension knows. Another major number changes what it already has. */
const contractMajor = 1;
/** The first minor number that describes how to open files. */
const openFilesMinor = 7;

const noFeatures: ProgramFeatures = {
  canLimit: false, canStop: false, canListParameters: false, canChooseStatements: false, canProtectFormulas: false,
  canOpenFiles: false, canListSnippets: false, canOpenText: false
};

const probeTimeoutMs = 60_000;

/** Tells whether a path is a folder or something inside it. Both must be absolute. */
export function isInside(folder: string, file: string): boolean {
  const relative = path.relative(folder, file);
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

/** Name of the command line of LUCK on this system. */
export function programName(): string {
  return process.platform === 'win32' ? 'Luck-cli.exe' : 'Luck';
}

function hasLuckName(executable: string): boolean {
  const name = path.basename(executable);
  return process.platform === 'win32' ? name.toLowerCase() === programName().toLowerCase() : name === programName();
}

/**
 * Checks the location of the program without starting it. A program inside the workspace is
 * refused, also through a link: whoever changes the project could replace it.
 */
export async function checkLocation(
  executable: string,
  workspaceFolders: readonly string[]
): Promise<LocationProblem | undefined> {
  if (executable === '') {
    return 'not-set';
  }
  if (!path.isAbsolute(executable)) {
    return 'not-absolute';
  }
  if (!hasLuckName(executable)) {
    return 'not-luck';
  }
  return checkFile(executable, workspaceFolders);
}

/** The same for the file alone, whatever its name is. */
async function checkFile(
  executable: string, workspaceFolders: readonly string[]
): Promise<'not-found' | 'in-workspace' | undefined> {
  let target: string;
  try {
    target = await realpath(executable);
    if (!(await stat(target)).isFile()) {
      return 'not-found';
    }
  } catch {
    return 'not-found';
  }
  for (const folder of workspaceFolders) {
    // A folder that cannot be resolved is still compared as it is written.
    const resolved = await realpath(folder).catch(() => folder);
    if (isInside(folder, executable) || isInside(resolved, target)) {
      return 'in-workspace';
    }
  }
  return undefined;
}

/**
 * The program that shows the window. On Windows it is next to the command line; the version of the Microsoft
 * Store lets other programs start only the command line, which opens the same window.
 */
export async function findWindowProgram(executable: string, workspaceFolders: readonly string[]): Promise<string> {
  if (process.platform !== 'win32') {
    return executable;
  }
  const window = path.join(path.dirname(executable), 'Luck.exe');
  return (await checkFile(window, workspaceFolders)) === undefined ? window : executable;
}

/**
 * Asks the program for its help and, when it has the option, for its version. It checks that the contract is
 * the known one and that the program has the options that the extension uses.
 */
export async function probeExecutable(executable: string, runner: CliRunner): Promise<ProgramProbe> {
  const ask = (args: readonly string[]): Promise<CliExit> =>
    runner.start({ executable, args, cwd: path.dirname(executable), timeoutMs: probeTimeoutMs }).finished;
  try {
    const exit = await ask(probeArguments);
    const help = decodeConsole(exit.stdout);
    let version: ProgramVersion | undefined;
    if (exit.code === 0 && hasVersionOption(help)) {
      const answer = await ask(versionArguments);
      version = answer.code === 0 ? parseProgramVersion(decodeConsole(answer.stdout)) : undefined;
      if (version?.contract[0] !== contractMajor) {
        return { problem: 'other-contract', features: noFeatures, version };
      }
    }
    const problem = exit.code === 0 && hasRequiredOptions(help) ? undefined : 'not-supported';
    const features = {
      canLimit: hasLimitOption(help), canStop: hasStopOption(help), canListParameters: hasParameterOption(help),
      canChooseStatements: hasStatementOptions(help), canProtectFormulas: hasProtectOption(help),
      canOpenFiles: version !== undefined && version.contract[1] >= openFilesMinor,
      canListSnippets: hasSnippetOption(help), canOpenText: hasNewTabOption(help)
    };
    return { problem, features, version };
  } catch {
    return { problem: 'not-started', features: noFeatures, version: undefined };
  }
}
