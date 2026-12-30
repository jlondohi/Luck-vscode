import { readdir } from 'node:fs/promises';
import * as path from 'node:path';
import { checkLocation, programName } from './executable';

/** LUCK is a folder that each user extracts where they want: these are the usual places. */
export function searchFolders(environment: NodeJS.ProcessEnv, platform: NodeJS.Platform, home: string): string[] {
  const inHome = ['', 'Downloads', 'Documents', 'Desktop', 'Apps', 'bin'].map((name) => path.join(home, name));
  const ofSystem =
    platform === 'win32'
      ? [
          ...[environment['LOCALAPPDATA']].map((folder) => folder && path.join(folder, 'Programs')),
          environment['ProgramFiles'],
          environment['SystemDrive'] && `${environment['SystemDrive']}\\`
        ]
      : [path.join(home, '.local'), path.join(home, '.local', 'share'), path.join(home, '.local', 'bin'), '/opt', '/usr/local'];
  const all = [...inHome, ...ofSystem].filter((folder): folder is string => folder !== undefined && path.isAbsolute(folder));
  return [...new Set(all)];
}

/** The folders of LUCK inside another one: "Luck", or the one that an extracted file creates. */
async function luckFolders(folder: string): Promise<string[]> {
  try {
    const entries = await readdir(folder, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isDirectory() && /^luck/i.test(entry.name))
      .map((entry) => path.join(folder, entry.name));
  } catch {
    // It does not exist or cannot be read: there is nothing to offer from it.
    return [];
  }
}

/**
 * Looks for the program in the given folders, up to two levels of folders of LUCK. It only reads
 * their names: nothing is started, and the user always chooses.
 */
export async function findPrograms(folders: readonly string[], workspaceFolders: readonly string[]): Promise<string[]> {
  const found = new Set<string>();
  for (const folder of folders) {
    for (const outer of await luckFolders(folder)) {
      for (const candidate of [outer, ...(await luckFolders(outer))]) {
        const program = path.join(candidate, programName());
        if ((await checkLocation(program, workspaceFolders)) === undefined) {
          found.add(program);
        }
      }
    }
  }
  return [...found];
}
