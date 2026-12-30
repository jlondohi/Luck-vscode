import { writeFile } from 'node:fs/promises';
import * as path from 'node:path';
import { buildParameterArguments, type StatementChoice } from '../cli/cliArguments';
import { decodeConsole } from '../cli/cliOutput';
import type { CliProcess } from '../cli/cliRunner';
import { createRunFolder, removeRunFolder } from '../cli/runFolder';
import { parseParameterList, type SqlParameter } from '../summary/parameterList';
import type { LuckProgram } from './executableCommands';
import type { CommandServices } from './services';

const listTimeoutMs = 30_000;

export interface ParameterQuery {
  /** Only the parameters of these statements. */
  readonly choice?: StatementChoice | undefined;
  /** The text of the editor, when it is not the one of the file. */
  readonly text?: string | undefined;
  /** A file that already has that text. */
  readonly source?: string | undefined;
  /** Receives each program that is started, so that the caller can end it. */
  readonly onStart?: (process: CliProcess) => void;
}

/**
 * Writes the values as a JSON object, which LUCK accepts as a parameter file. The characters that
 * a YAML reader would refuse or change are escaped, for the versions that read it as YAML.
 */
export function toParameterText(values: ReadonlyMap<string, string>): string {
  const text = JSON.stringify(Object.fromEntries(values), null, 2);
  return `${text.replace(/[\u007f-\u009f\u2028\u2029\ufeff]/g, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`)}\n`;
}

async function listParameters(
  program: LuckProgram, services: CommandServices, sqlFile: string, parameterFile: string | undefined,
  { choice, onStart }: ParameterQuery
): Promise<SqlParameter[] | undefined> {
  const process = services.runner.start({
    executable: program.executable,
    args: buildParameterArguments(sqlFile, parameterFile, choice),
    cwd: path.dirname(program.executable),
    timeoutMs: listTimeoutMs
  });
  onStart?.(process);
  const exit = await process.finished;
  // Neither the output nor the errors go to the log: they have the values.
  return exit.code === 0 ? parseParameterList(decodeConsole(exit.stdout)) : undefined;
}

/** The values of the chosen parameter file, replaced by the ones that the user wrote. */
function mergeValues(parameters: readonly SqlParameter[], edits: ReadonlyMap<string, string>): Map<string, string> {
  const values = new Map<string, string>();
  for (const { key, value, origin } of parameters) {
    const written = edits.get(key) ?? (origin === 'file' ? value : null);
    if (written !== null) {
      values.set(key, written);
    }
  }
  return values;
}

/** The values that a run would use, or undefined when LUCK cannot tell them. */
export async function readValues(
  program: LuckProgram, services: CommandServices, sqlFile: string, query: ParameterQuery = {}
): Promise<Map<string, string> | undefined> {
  const parameters = await listParameters(program, services, query.source ?? sqlFile, services.parameters.get(sqlFile), query);
  return parameters === undefined ? undefined : mergeValues(parameters, services.edits.get(sqlFile));
}

/** Writes a file that only the user can read, and that must not exist. */
export async function writeValues(file: string, values: ReadonlyMap<string, string>): Promise<void> {
  await writeFile(file, toParameterText(values), { flag: 'wx', mode: 0o600 });
}

/**
 * Asks LUCK for the parameters of a file with their current values; it also checks their types. The
 * text that is not saved and the values that the user wrote go in private files, deleted at the end.
 */
export async function readParameters(
  program: LuckProgram, services: CommandServices, sqlFile: string, storageFolder: string,
  query: ParameterQuery = {}
): Promise<SqlParameter[] | undefined> {
  const edits = services.edits.get(sqlFile);
  const chosen = services.parameters.get(sqlFile);
  if (edits.size === 0 && query.text === undefined) {
    return listParameters(program, services, query.source ?? sqlFile, chosen, query);
  }
  const { folder } = await createRunFolder(storageFolder);
  try {
    let source = query.source ?? sqlFile;
    if (query.text !== undefined) {
      source = path.join(folder, 'text.sql');
      await writeFile(source, query.text, { flag: 'wx', mode: 0o600 });
    }
    if (edits.size === 0) {
      return await listParameters(program, services, source, chosen, query);
    }
    let values: ReadonlyMap<string, string> = edits;
    if (chosen !== undefined) {
      const saved = await listParameters(program, services, source, chosen, query);
      if (saved === undefined) {
        return undefined;
      }
      values = mergeValues(saved, edits);
    }
    const file = path.join(folder, 'values.sqlp');
    await writeValues(file, values);
    return await listParameters(program, services, source, file, query);
  } finally {
    await removeRunFolder(folder);
  }
}
