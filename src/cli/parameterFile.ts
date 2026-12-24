import { stat } from 'node:fs/promises';
import * as path from 'node:path';

/** Identifies a file by its path; Windows ignores the case. */
export function fileKey(file: string): string {
  return process.platform === 'win32' ? file.toLowerCase() : file;
}

/** The parameter file that would accompany a .sql file: the same name in the same folder. */
export function companionOf(sqlFile: string): string {
  const { dir, name } = path.parse(sqlFile);
  return path.join(dir, `${name}.sqlp`);
}

/** Tells whether a path is an existing parameter file. Its content is never read here. */
export async function isParameterFile(file: string): Promise<boolean> {
  if (!path.isAbsolute(file) || path.extname(file).toLowerCase() !== '.sqlp') {
    return false;
  }
  return stat(file).then((info) => info.isFile(), () => false);
}
