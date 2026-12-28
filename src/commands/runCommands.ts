import { rm } from 'node:fs/promises';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { buildRunArguments, isValidDataSource } from '../cli/cliArguments';
import { decodeConsole } from '../cli/cliOutput';
import type { CliExit, CliProcess } from '../cli/cliRunner';
import { fileKey, isParameterFile } from '../cli/parameterFile';
import { createRunFolder, pruneRunFolders, type RunFolder } from '../cli/runFolder';
import { readMaxRows } from '../configuration/extensionSettings';
import type { SqlParameter } from '../summary/parameterList';
import { interpretRun, type RunOutcome } from '../summary/runOutcome';
import { readSummary, type StatementResult } from '../summary/runSummary';
import { selectDataSource } from './dataSourceCommands';
import { ensureTrusted, requireExecutable, type LuckProgram } from './executableCommands';
import { askForValue } from './parameterInput';
import { readParameters, readValues, writeValues } from './parameterValues';
import type { CommandServices } from './services';
import { requireSqlDocument } from './sqlDocument';

/** Runs whose files are kept, counting the new one. */
const keptRuns = 10;
/** A driver can take long to obey; after this time the user can force the end. */
const forcedEndDelayMs = 10_000;
const maxDetailLength = 300;

/** Asks whether to save the file before the run. */
export type SaveQuestion = (fileName: string) => Promise<boolean>;

async function askToSave(fileName: string): Promise<boolean> {
  const save = vscode.l10n.t('Save and Run');
  const answer = await vscode.window.showWarningMessage(
    vscode.l10n.t('{0} has changes that are not saved. LUCK reads the file on the disk.', toDetail(fileName)),
    { modal: true },
    save
  );
  return answer === save;
}

function isUnsaved(document: vscode.TextDocument): boolean {
  return document.isDirty;
}

/** Makes a text of LUCK, a driver or a file name fit for a notification, where "[a](b)" would be a link. */
export function toDetail(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim().replaceAll('](', '] (');
  return line.length > maxDetailLength ? `${line.slice(0, maxDetailLength)}...` : line;
}

function lastLine(bytes: Uint8Array): string {
  return toDetail(decodeConsole(bytes).trimEnd().split(/\r?\n/).at(-1) ?? '');
}

function lineOf(statement: StatementResult | undefined): string {
  return statement?.line?.toString() ?? vscode.l10n.t('unknown');
}

/** What a run uses, once everything was checked. */
interface RunRequest {
  readonly document: vscode.TextDocument;
  readonly program: LuckProgram;
  readonly dataSource: string;
  readonly parameterFile: string | undefined;
}

/** Everything that the message about the end of a run needs. */
interface FinishedRun {
  readonly outcome: RunOutcome;
  readonly exit: CliExit;
  readonly fileName: string;
  readonly dataSource: string;
  readonly cancelled: boolean;
}

/** Shows how a run ended, with the given buttons, and returns the chosen one. */
function showOutcome(
  { outcome, exit, fileName, dataSource, cancelled }: FinishedRun,
  buttons: readonly string[]
): Thenable<string | undefined> {
  const { kind, statements } = outcome;
  const executed = statements.filter(({ status }) => status === 'executed').length;
  switch (kind) {
    case 'completed': {
      const partial = statements.filter(({ truncated }) => truncated).length;
      const columns = statements.reduce((total, { warnings }) => total + warnings.length, 0);
      const message = [vscode.l10n.t('LUCK ran {0}. Statements executed: {1}.', fileName, executed)];
      if (partial > 0) {
        message.push(vscode.l10n.t('Partial results, because of the limit of rows: {0}.', partial));
      }
      if (columns > 0) {
        message.push(vscode.l10n.t('Columns of numbers saved as text, listed in the results: {0}.', columns));
      }
      return vscode.window.showInformationMessage(message.join(' '), ...buttons);
    }
    case 'statement-failed': {
      const failed = statements.find(({ status }) => status === 'failed');
      return vscode.window.showErrorMessage(
        vscode.l10n.t(
          'Statement {0} of {1} failed (line {2}). {3}',
          failed?.number ?? '', fileName, lineOf(failed), toDetail(failed?.error ?? '')
        ),
        ...buttons
      );
    }
    case 'assertion-failed': {
      const failed = statements.find(({ status }) => status === 'assertion-failed');
      return vscode.window.showErrorMessage(
        vscode.l10n.t(
          'The assertion of statement {0} of {1} was not met (line {2}).',
          failed?.number ?? '', fileName, lineOf(failed)
        ),
        ...buttons
      );
    }
    case 'refused':
      return vscode.window.showErrorMessage(
        vscode.l10n.t('LUCK did not accept {0} and executed nothing. {1}', fileName, lastLine(exit.stderr)),
        ...buttons
      );
    case 'not-connected':
      return vscode.window.showErrorMessage(
        vscode.l10n.t(
          'LUCK could not connect to {0} and executed nothing. {1}',
          toDetail(dataSource), lastLine(exit.stderr)
        ),
        ...buttons
      );
    case 'cancelled': {
      const message = [
        vscode.l10n.t(
          'The run of {0} was cancelled. Statements executed before, which are not undone: {1}.',
          fileName, executed
        )
      ];
      if (statements.some(({ status }) => status === 'stopped')) {
        message.push(vscode.l10n.t('The statement that was stopped may have changed data.'));
      }
      return vscode.window.showWarningMessage(message.join(' '), ...buttons);
    }
    case 'unknown':
      return vscode.window.showWarningMessage(
        cancelled
          ? vscode.l10n.t(
              'The run of {0} was stopped and its result is unknown. Some statements may have been executed: check the database.',
              fileName
            )
          : vscode.l10n.t(
              'LUCK ended without confirming the result of {0} (exit code {1}). Some statements may have been executed: check the database.',
              fileName, exit.code ?? vscode.l10n.t('unknown')
            ),
        ...buttons
      );
  }
}

/** A run that ended, and how to tell it to the user. */
interface EndedRun {
  readonly outcome: RunOutcome;
  readonly tell: () => void;
}

/** Runs the active .sql file, one at a time in each window: a repeated key must not run it twice. */
export class FileRunner implements vscode.Disposable {
  private busy = false;
  private active: CliProcess | undefined;
  private cancelled = false;
  private forcedEndTimer: NodeJS.Timeout | undefined;
  private toldNoLimit = false;

  constructor(
    private readonly services: CommandServices,
    private readonly storageFolder: string,
    private readonly confirmSave: SaveQuestion = askToSave
  ) {}

  /**
   * Runs the file that the button of an editor gives, or the active one. Returns how the run ended,
   * or undefined when it did not start.
   */
  async runActiveFile(target?: unknown): Promise<RunOutcome | undefined> {
    if (!ensureTrusted()) {
      return undefined;
    }
    const document = requireSqlDocument(target);
    if (document === undefined) {
      return undefined;
    }
    if (this.busy) {
      if (this.cancelled && this.active !== undefined) {
        // The first offer can have been dismissed: without another one the run could not be ended.
        void this.offerForcedEnd(this.active);
        return undefined;
      }
      void vscode.window.showWarningMessage(vscode.l10n.t('LUCK is already running a file in this window.'));
      return undefined;
    }
    this.busy = true;
    try {
      return await this.run(document);
    } finally {
      this.busy = false;
    }
  }

  /** Asks LUCK to stop, and offers to force it when it does not obey. */
  cancel(): void {
    const process = this.active;
    if (process === undefined || this.cancelled) {
      return;
    }
    this.cancelled = true;
    process.interrupt();
    // The progress closes with its button, and the database can take long to answer.
    vscode.window.setStatusBarMessage(
      vscode.l10n.t('LUCK: waiting for the run to stop'),
      process.finished.catch(() => undefined)
    );
    this.forcedEndTimer = setTimeout(() => {
      void this.offerForcedEnd(process);
    }, forcedEndDelayMs);
  }

  /** No program outlives the window that started it. */
  dispose(): void {
    clearTimeout(this.forcedEndTimer);
    this.active?.terminate();
  }

  private async run(document: vscode.TextDocument): Promise<RunOutcome | undefined> {
    const program = await requireExecutable(this.services);
    if (program === undefined) {
      return undefined;
    }
    const stored = this.services.dataSource.get();
    const dataSource =
      stored !== undefined && isValidDataSource(stored) ? stored : await selectDataSource(this.services);
    if (dataSource === undefined || !(await this.ensureSaved(document))) {
      return undefined;
    }
    const parameterFile = this.services.parameters.get(document.uri.fsPath);
    if (parameterFile !== undefined && !(await this.ensureParameters(parameterFile))) {
      return undefined;
    }
    const request = { document, program, dataSource, parameterFile };
    let ended = await this.runWithProgress(request);
    // Nothing ran: the usual reason is a parameter without a value, so it is asked and tried once more.
    if (ended?.outcome.kind === 'refused' && program.canListParameters && (await this.askForValues(request))) {
      ended = await this.runWithProgress(request);
    }
    ended?.tell();
    return ended?.outcome;
  }

  /** Asks for the values that are missing or not valid. Returns whether the user gave all of them. */
  private async askForValues({ document, program }: RunRequest): Promise<boolean> {
    const sqlFile = document.uri.fsPath;
    let parameters: SqlParameter[] | undefined;
    try {
      parameters = await readParameters(program, this.services, sqlFile, this.storageFolder);
    } catch {
      // The message of the refused run is shown instead.
      this.services.log.warn('Run: the parameters could not be read');
    }
    const pending = (parameters ?? []).filter(({ missing, problem }) => missing || problem !== null);
    for (const parameter of pending) {
      const value = await askForValue(parameter);
      if (value === undefined) {
        return false;
      }
      this.services.edits.set(sqlFile, parameter.key, value);
    }
    return pending.length > 0;
  }

  private runWithProgress(request: RunRequest): Thenable<EndedRun | undefined> {
    const { document, dataSource, parameterFile } = request;
    const fileName = toDetail(path.basename(document.uri.fsPath));
    const sourceName = toDetail(dataSource);
    return vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title:
          parameterFile === undefined
            ? vscode.l10n.t('LUCK: running {0} on {1}', fileName, sourceName)
            : vscode.l10n.t(
                'LUCK: running {0} on {1} with {2}',
                fileName, sourceName, toDetail(path.basename(parameterFile))
              ),
        cancellable: true
      },
      async (...[, token]) => {
        const listener = token.onCancellationRequested(() => {
          this.cancel();
        });
        try {
          return await this.execute(request, token);
        } finally {
          listener.dispose();
        }
      }
    );
  }

  private async ensureSaved(document: vscode.TextDocument): Promise<boolean> {
    if (!isUnsaved(document)) {
      return true;
    }
    if (!(await this.confirmSave(path.basename(document.uri.fsPath)))) {
      return false;
    }
    await document.save();
    if (isUnsaved(document)) {
      void vscode.window.showErrorMessage(vscode.l10n.t('The file could not be saved, so it was not run.'));
      return false;
    }
    return true;
  }

  /** Checks the chosen parameter file, and that its changes in the editor are saved too. */
  private async ensureParameters(file: string): Promise<boolean> {
    if (!(await isParameterFile(file))) {
      void vscode.window.showErrorMessage(
        vscode.l10n.t('The parameter file {0} no longer exists. Select it again; nothing was executed.', toDetail(path.basename(file)))
      );
      return false;
    }
    const document = vscode.workspace.textDocuments.find(
      ({ uri }) => uri.scheme === 'file' && fileKey(uri.fsPath) === fileKey(file)
    );
    return document === undefined || this.ensureSaved(document);
  }

  private async execute(
    { document, program, dataSource, parameterFile }: RunRequest,
    token: vscode.CancellationToken
  ): Promise<EndedRun | undefined> {
    const { log, runner, results, diagnostics, edits } = this.services;
    const sqlFile = document.uri.fsPath;
    try {
      await pruneRunFolders(this.storageFolder, keptRuns - 1);
    } catch {
      // A file of an old run can be open in another program; the next run tries again.
      log.warn('Run: some old files could not be deleted');
    }
    let exit: CliExit;
    let files: RunFolder;
    let version: number | undefined;
    let valuesFile: string | undefined;
    try {
      files = await createRunFolder(this.storageFolder);
      let usedFile = parameterFile;
      if (program.canListParameters && edits.get(sqlFile).size > 0) {
        const values = await readValues(program, this.services, sqlFile);
        if (values === undefined) {
          throw new Error('The values of the parameters are not known');
        }
        valuesFile = path.join(files.folder, 'values.sqlp');
        await writeValues(valuesFile, values);
        usedFile = valuesFile;
      }
      const args = buildRunArguments({
        sqlFile, dataSource, summaryFile: files.summaryFile, parameterFile: usedFile, stopOnInput: program.canStop,
        output: { folder: files.outputFolder, format: 'csv', limit: this.limitFor(program) }
      });
      if (token.isCancellationRequested) {
        return undefined;
      }
      this.cancelled = false;
      diagnostics.clear(document.uri);
      // Changed again after it was saved: the lines of the editor are not the ones that run.
      version = isUnsaved(document) ? undefined : document.version;
      // The folder of the run, and not the one of the project, whose files could affect the program.
      this.active = runner.start({ executable: program.executable, args, cwd: files.folder, stopOnInput: program.canStop });
      exit = await this.active.finished;
    } catch {
      // The error is not logged: its text can hold the arguments.
      log.error('Run: the program could not be started');
      void vscode.window.showErrorMessage(vscode.l10n.t('The run could not be started. Nothing was executed.'));
      return undefined;
    } finally {
      this.active = undefined;
      clearTimeout(this.forcedEndTimer);
      if (valuesFile !== undefined) {
        await rm(valuesFile, { force: true }).catch(() => {
          log.warn('Run: the temporary values could not be deleted');
        });
      }
    }
    const outcome = interpretRun(exit.code, await readSummary(files.summaryFile));
    // Neither the file, the data source nor the messages of LUCK: they can hold private data.
    log.info(`Run: ${outcome.kind}, exit code ${exit.code ?? 'none'}, statements ${outcome.statements.length}`);
    if (outcome.kind === 'statement-failed' || outcome.kind === 'assertion-failed') {
      diagnostics.show(document, version, outcome.statements);
    }
    const hasResults = results.set(files, outcome.statements);
    const finished = { outcome, exit, fileName: toDetail(path.basename(sqlFile)), dataSource, cancelled: this.cancelled };
    return {
      outcome,
      tell: () => {
        // Not awaited: the message can stay open long after the run.
        void this.report(finished, hasResults);
      }
    };
  }

  /** The limit of the user, when the program has the option; if not, the user is told once. */
  private limitFor({ canLimit }: LuckProgram): number | undefined {
    const limit = readMaxRows();
    if (limit === undefined || canLimit) {
      return limit;
    }
    if (!this.toldNoLimit) {
      this.toldNoLimit = true;
      void vscode.window.showWarningMessage(
        vscode.l10n.t('This version of LUCK cannot limit the rows, so every row is saved. Update LUCK to use the limit.')
      );
    }
    return undefined;
  }

  private async report(run: FinishedRun, hasResults: boolean): Promise<void> {
    const open = vscode.l10n.t('Open Results');
    if ((await showOutcome(run, hasResults ? [open] : [])) === open) {
      await this.services.results.open();
    }
  }

  private async offerForcedEnd(process: CliProcess): Promise<void> {
    const force = vscode.l10n.t('Force End');
    const answer = await vscode.window.showWarningMessage(
      vscode.l10n.t('LUCK is still waiting for the database. If you force the end, the result will be unknown.'),
      force
    );
    // The answer can arrive when the run already ended.
    if (answer === force && this.active === process) {
      process.terminate();
    }
  }
}
