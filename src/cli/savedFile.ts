import { copyFile, open, rename, rm } from 'node:fs/promises';
import * as path from 'node:path';

/** Attempts to find a name that is not used, such as "20260102-030405-3.csv". */
const maxNames = 1000;

/** The name, without extension, that LUCK gives to the file of a query: the local date and time. */
export function savedFileName(when: Date): string {
  const digits = (value: number, length = 2): string => value.toString().padStart(length, '0');
  const date = `${digits(when.getFullYear(), 4)}${digits(when.getMonth() + 1)}${digits(when.getDate())}`;
  return `${date}-${digits(when.getHours())}${digits(when.getMinutes())}${digits(when.getSeconds())}`;
}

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

/**
 * Moves a file to a folder with another name and the same extension, without replacing any other one, and
 * returns its new path. A repeated name gets a number from 2, as in LUCK.
 */
export async function moveToFreeName(source: string, folder: string, name: string): Promise<string> {
  const extension = path.extname(source);
  for (let count = 1; count <= maxNames; count += 1) {
    const target = path.join(folder, `${name}${count === 1 ? '' : `-${count}`}${extension}`);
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
