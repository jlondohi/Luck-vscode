import { copyFile, open, rename, rm } from 'node:fs/promises';
import * as path from 'node:path';

/** Attempts to find a name that is not used, such as "report-02 (3).csv". */
const maxNames = 1000;

/** Moves a file, also to another disk. A file with that name is replaced: the caller asked for it. */
export async function moveFile(source: string, target: string): Promise<void> {
  try {
    await rename(source, target);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EXDEV') {
      throw error;
    }
    await copyFile(source, target);
    await rm(source, { force: true });
  }
}

/** Moves a file to a folder without replacing any other one, and returns its new path. */
export async function moveToFreeName(source: string, folder: string): Promise<string> {
  const { name, ext } = path.parse(source);
  for (let count = 0; count < maxNames; count += 1) {
    const target = path.join(folder, count === 0 ? `${name}${ext}` : `${name} (${count})${ext}`);
    try {
      // It takes the name: two windows that save at once never get the same one.
      await (await open(target, 'wx')).close();
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
        continue;
      }
      throw error;
    }
    try {
      await moveFile(source, target);
    } catch (error) {
      await rm(target, { force: true });
      throw error;
    }
    return target;
  }
  throw new Error('No free name for the file');
}
