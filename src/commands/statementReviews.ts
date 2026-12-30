import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { isValidDataSource } from '../cli/cliArguments';
import type { StatementList } from '../summary/statementList';
import { findExecutable, type LuckProgram } from './executableCommands';
import type { CommandServices } from './services';
import { readStatements } from './statementReview';

/** The settings of LUCK and of the organization can change, so a review is not used for long. */
const validMs = 5 * 60 * 1000;
const maxReviews = 20;
const warmDelayMs = 300;

interface KnownReview {
  readonly time: number;
  readonly list: Promise<StatementList | undefined>;
}

/**
 * Keeps the reviews of the files that did not change, so that a run does not wait for them. They
 * are found by the hash of the file, which LUCK checks again before it executes anything.
 */
export class StatementReviews implements vscode.Disposable {
  private readonly known = new Map<string, KnownReview>();
  private timer: NodeJS.Timeout | undefined;
  private listeners: vscode.Disposable | undefined;

  constructor(private readonly services: CommandServices) {}

  /** The review of a file as it is on the disk, or undefined when LUCK cannot give it. */
  async get(program: LuckProgram, sqlFile: string, dataSource: string): Promise<StatementList | undefined> {
    let hash: string;
    try {
      hash = createHash('sha256').update(await readFile(sqlFile)).digest('hex');
    } catch {
      // The file cannot be read: LUCK could not either.
      return undefined;
    }
    const key = JSON.stringify([program.executable, dataSource, hash]);
    const found = this.known.get(key);
    if (found !== undefined && Date.now() - found.time < validMs) {
      const list = await found.list;
      if (list !== undefined) {
        return list;
      }
    }
    const list = readStatements(program, this.services, sqlFile, dataSource);
    this.known.delete(key);
    this.known.set(key, { time: Date.now(), list });
    for (const old of [...this.known.keys()].slice(0, -maxReviews)) {
      this.known.delete(old);
    }
    const read = await list;
    if (read?.sha256.toLowerCase() !== hash) {
      // It failed, or the file changed in between: the next run asks again.
      this.known.delete(key);
    }
    return read;
  }

  /** Reviews the active file in the background when it opens, is saved or gets a data source. */
  watch(): void {
    const warm = (): void => {
      clearTimeout(this.timer);
      this.timer = setTimeout(() => {
        void this.warm(vscode.window.activeTextEditor?.document);
      }, warmDelayMs);
    };
    this.listeners = vscode.Disposable.from(
      vscode.window.onDidChangeActiveTextEditor(warm),
      vscode.workspace.onDidSaveTextDocument(warm),
      this.services.dataSource.onDidChange(warm)
    );
    warm();
  }

  async warm(document: vscode.TextDocument | undefined): Promise<void> {
    const dataSource = this.services.dataSource.get();
    if (
      document?.uri.scheme !== 'file' || document.isDirty || path.extname(document.uri.fsPath).toLowerCase() !== '.sql' ||
      dataSource === undefined || !isValidDataSource(dataSource)
    ) {
      return;
    }
    const program = await findExecutable(this.services);
    if (program?.canChooseStatements === true) {
      await this.get(program, document.uri.fsPath, dataSource);
    }
  }

  dispose(): void {
    clearTimeout(this.timer);
    this.listeners?.dispose();
  }
}
