import { writeFile } from 'node:fs/promises';
import * as path from 'node:path';
import type * as vscode from 'vscode';
import { createRunFolder, removeRunFolder } from '../cli/runFolder';
import type { CommandServices } from './services';

/** Writes a text in a private file, gives its path to an action, and deletes it when the action ends. */
export async function withTextFile<T>(
  text: string, name: string, storageFolder: string, { log }: CommandServices, action: (file: string) => Promise<T>
): Promise<T> {
  const { folder } = await createRunFolder(storageFolder);
  try {
    const file = path.join(folder, name);
    await writeFile(file, text, { flag: 'wx', mode: 0o600 });
    return await action(file);
  } finally {
    await removeRunFolder(folder).catch(() => {
      log.warn('Run: its temporary files could not be deleted yet');
    });
  }
}

/**
 * Gives an action a file with the text of the screen: the one of the document, or a private copy with the
 * same name when it has changes. The file of the user is never saved here.
 */
export async function withDocumentText<T>(
  document: vscode.TextDocument, storageFolder: string, services: CommandServices, action: (file: string) => Promise<T>
): Promise<T> {
  const file = document.uri.fsPath;
  return document.isDirty ? withTextFile(document.getText(), path.basename(file), storageFolder, services, action) : action(file);
}
