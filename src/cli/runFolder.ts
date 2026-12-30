import { access, mkdir, mkdtemp, readdir, realpath, rm, stat } from 'node:fs/promises';
import * as path from 'node:path';
import type { SavedFormat } from './cliArguments';
import { isInside } from './executable';

/** Where a run leaves its files. Each run has a new folder, so nothing is ever overwritten. */
export interface RunFolder {
  readonly folder: string;
  readonly summaryFile: string;
  /** LUCK creates it when it saves the first rows. */
  readonly outputFolder: string;
}

const summaryName = 'summary.json';
/** The names that `createRunFolder` gives. Anything else in the storage is never deleted. */
const runFolderName = /^(\d{13})-[A-Za-z0-9]{6}$/;
const dayMs = 24 * 60 * 60 * 1000;

/** Creates the folder of a run inside the private storage of the extension. */
export async function createRunFolder(storageFolder: string): Promise<RunFolder> {
  const root = path.join(storageFolder, 'runs');
  await mkdir(root, { recursive: true });
  const folder = await mkdtemp(path.join(root, `${Date.now()}-`));
  return { folder, summaryFile: path.join(folder, summaryName), outputFolder: path.join(folder, 'output') };
}

/**
 * Tells whether a path of a summary is a file that LUCK saved in the output folder of its run.
 * The text of the path is checked before the disk is touched: only reading the state of a
 * network path would already send the credentials of the user to another computer.
 */
export async function isSavedOutput(outputFolder: string, output: string, format: SavedFormat): Promise<boolean> {
  const name = path.basename(output);
  // On Windows, a colon in the name would choose another stream of the file.
  if (!path.isAbsolute(output) || !isInside(outputFolder, output) || name.includes(':') || path.extname(name).toLowerCase() !== `.${format}`) {
    return false;
  }
  try {
    const file = await realpath(output);
    return isInside(await realpath(outputFolder), file) && (await stat(file)).isFile();
  } catch {
    return false;
  }
}

async function exists(file: string): Promise<boolean> {
  return access(file).then(() => true, () => false);
}

/**
 * Deletes the folders that a window left when it closed in the middle of a run. A run deletes its
 * own, so only the ones of more than a day are taken: another window can be using the rest. A
 * folder that cannot be deleted does not stop the others; the error is raised at the end.
 */
export async function pruneRunFolders(
  storageFolder: string,
  remove: (folder: string) => Promise<void> = removeRunFolder
): Promise<void> {
  const root = path.join(storageFolder, 'runs');
  if (!(await exists(root))) {
    return;
  }
  const errors: unknown[] = [];
  for (const entry of await readdir(root, { withFileTypes: true })) {
    const created = runFolderName.exec(entry.name)?.[1];
    if (entry.isDirectory() && created !== undefined && Date.now() - Number(created) > dayMs) {
      await remove(path.join(root, entry.name)).catch((error: unknown) => errors.push(error));
    }
  }
  if (errors.length > 0) {
    throw new AggregateError(errors, 'Some old runs could not be deleted');
  }
}

/** Deletes the folder of a run with everything in it. */
export async function removeRunFolder(folder: string): Promise<void> {
  await rm(folder, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
}
