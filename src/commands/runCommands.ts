import { stat } from 'node:fs/promises';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { buildRunArguments, isValidDataSource, savedFormats, type SavedFormat, type StatementChoice } from '../cli/cliArguments';
import { decodeConsole } from '../cli/cliOutput';
import type { CliExit, CliProcess } from '../cli/cliRunner';
import { fileKey, isParameterFile } from '../cli/parameterFile';
import { createRunFolder, isSavedOutput, pruneRunFolders, removeRunFolder, type RunFolder } from '../cli/runFolder';
import { moveFile, moveToFreeName, savedFileName } from '../cli/savedFile';
import { readMaxRows } from '../configuration/extensionSettings';
import type { SqlParameter } from '../summary/parameterList';
import { interpretRun, type RunOutcome } from '../summary/runOutcome';
import { readSummary, type StatementResult } from '../summary/runSummary';
import { statementAt, type ListedStatement } from '../summary/statementList';
import { fillAssistant, wordAt } from '../summary/snippetList';
import { selectDataSource } from './dataSourceCommands';
import { withDocumentText, withTextFile } from './documentText';
import { ensureTrusted, requireExecutable, type LuckProgram } from './executableCommands';
import { toDetail } from './notificationText';
import { readParameters, readValues, writeValues } from './parameterValues';
import type { CommandServices } from './services';
import { chooseAssistant, ensureSnippets } from './snippetCommands';
import { requireSqlDocument } from './sqlDocument';
import { confirmReview, confirmWithoutReview } from './statementReview';
import { StatementReviews } from './statementReviews';
import { cursorOf, readStatementText } from './statementText';

/** A driver can take long to obey; after this time the user can force the end. */
const forcedEndDelayMs = 10_000;

/** Asks whether to save the file before the run. */
export type SaveQuestion = (fileName: string) => Promise<boolean>;

/** Shows where the value of a parameter is written. */
export type ParameterRequest = (document: vscode.TextDocument, key: string) => Promise<void>;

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

function lastLine(bytes: Uint8Array): string {
  return toDetail(decodeConsole(bytes).trimEnd().split(/\r?\n/).at(-1) ?? '');
}

function lineOf(statement: StatementResult | undefined): string {
  return statement?.line?.toString() ?? vscode.l10n.t('unknown');
}

/** An assistant of LUCK that runs in place of the text of the file. */
interface AssistantRun {
  readonly title: string;
  /** The values of its parameters. */
  readonly values: ReadonlyMap<string, string>;
}

/** What runs, for the messages: a file, one of its statements or an assistant. */
function runName(document: vscode.TextDocument, statement: ListedStatement | undefined, assistant?: AssistantRun): string {
  if (assistant !== undefined) {
    return toDetail(assistant.title);
  }
  const file = toDetail(path.basename(document.uri.fsPath));
  return statement === undefined
    ? file
    : vscode.l10n.t('statement {0} (line {1}) of {2}', statement.number, statement.textStart.line, file);
}

/** Where the rows of a query go instead of the table. */
interface SaveRequest {
  readonly format: SavedFormat;
  /** Without it, a new file in the folder of downloads. */
  readonly target?: string;
  /** F5 with a LUCK that can protect the texts: as in its window, the file opens at once, usually in a spreadsheet. */
  readonly forSpreadsheet: boolean;
}

/** What the user asked for. */
type RunMode = 'file' | 'statement' | 'save' | 'save-as' | 'assistant';

/** What a run uses, once everything was checked. */
interface RunRequest {
  readonly document: vscode.TextDocument;
  /** The file that LUCK reads: the one of the document, or a private copy of a text that is not saved. */
  readonly source: string;
  /** The version of the text that runs. */
  readonly version: number;
  readonly program: LuckProgram;
  readonly dataSource: string;
  readonly parameterFile: string | undefined;
  /** Without it, the program cannot choose or check them and runs the whole file. */
  readonly choice: StatementChoice | undefined;
  /** The only statement that runs, when it is not the whole file. */
  readonly statement: ListedStatement | undefined;
  readonly save?: SaveRequest | undefined;
  readonly assistant?: AssistantRun | undefined;
}

/** Everything that the message about the end of a run needs. */
interface FinishedRun {
  readonly outcome: RunOutcome;
  readonly exit: CliExit;
  readonly fileName: string;
  readonly dataSource: string;
  readonly cancelled: boolean;
}

/** Shows how a run ended. */
function showOutcome({ outcome, exit, fileName, dataSource, cancelled }: FinishedRun): void {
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
        message.push(vscode.l10n.t('Columns of numbers kept as text, listed in the results: {0}.', columns));
      }
      void vscode.window.showInformationMessage(message.join(' '));
      return;
    }
    case 'statement-failed': {
      const failed = statements.find(({ status }) => status === 'failed');
      void vscode.window.showErrorMessage(
        vscode.l10n.t(
          'Statement {0} of {1} failed (line {2}). {3}',
          failed?.number ?? '', fileName, lineOf(failed), toDetail(failed?.error ?? '')
        )
      );
      return;
    }
    case 'assertion-failed': {
      const failed = statements.find(({ status }) => status === 'assertion-failed');
      void vscode.window.showErrorMessage(
        vscode.l10n.t(
          'The assertion of statement {0} of {1} was not met (line {2}).',
          failed?.number ?? '', fileName, lineOf(failed)
        )
      );
      return;
    }
    case 'refused':
      void vscode.window.showErrorMessage(
        vscode.l10n.t('LUCK did not accept {0} and executed nothing. {1}', fileName, lastLine(exit.stderr))
      );
      return;
    case 'not-connected':
      void vscode.window.showErrorMessage(
        vscode.l10n.t(
          'LUCK could not connect to {0} and executed nothing. {1}',
          toDetail(dataSource), lastLine(exit.stderr)
        )
      );
      return;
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
      void vscode.window.showWarningMessage(message.join(' '));
      return;
    }
    case 'unknown':
      void vscode.window.showWarningMessage(
        cancelled
          ? vscode.l10n.t(
              'The run of {0} was stopped and its result is unknown. Some statements may have been executed: check the database.',
              fileName
            )
          : vscode.l10n.t(
              'LUCK ended without confirming the result of {0} (exit code {1}). Some statements may have been executed: check the database.',
              fileName, exit.code ?? vscode.l10n.t('unknown')
            )
      );
      return;
  }
}

/** The file of a saved query; without it, the query had no rows. */
interface SavedQuery {
  readonly file: string | undefined;
  readonly rows: number | null;
  readonly forSpreadsheet: boolean;
}

/** A run that ended, and how to tell it to the user. */
interface EndedRun {
  readonly outcome: RunOutcome;
  readonly tell: () => void;
}

/** Runs the active .sql file, one at a time in each window: a repeated key must not run it twice. */
export class FileRunner implements vscode.Disposable {
  readonly reviews: StatementReviews;
  private busy = false;
  private active: CliProcess | undefined;
  private cancelled = false;
  private forcedEndTimer: NodeJS.Timeout | undefined;
  private toldNoLimit = false;

  constructor(
    private readonly services: CommandServices,
    private readonly storageFolder: string,
    private readonly showParameter: ParameterRequest = () => Promise.resolve(),
    private readonly confirmSave: SaveQuestion = askToSave
  ) {
    this.reviews = new StatementReviews(services);
  }

  /**
   * Runs the file that the button of an editor gives, or the active one. Returns how the run ended,
   * or undefined when it did not start.
   */
  async runActiveFile(target?: unknown): Promise<RunOutcome | undefined> {
    return this.start(target, 'file');
  }

  /** The same for the statement where the cursor is, as F9 in the window of LUCK. */
  async runStatement(target?: unknown): Promise<RunOutcome | undefined> {
    return this.start(target, 'statement');
  }

  /** Saves every row of the statement of the cursor, without showing them, as F5 in the window of LUCK. */
  async saveStatement(target: unknown, chooseFile: boolean): Promise<RunOutcome | undefined> {
    return this.start(target, chooseFile ? 'save-as' : 'save');
  }

  /** Runs an assistant of LUCK that the user chooses, on the table or the statement of the cursor. */
  async runAssistant(target?: unknown): Promise<RunOutcome | undefined> {
    return this.start(target, 'assistant');
  }

  private async start(target: unknown, mode: RunMode): Promise<RunOutcome | undefined> {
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
      return await this.run(document, mode);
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
    this.reviews.dispose();
    this.active?.terminate();
  }

  private async run(document: vscode.TextDocument, mode: RunMode): Promise<RunOutcome | undefined> {
    const onlyStatement = mode !== 'file' && mode !== 'assistant';
    const program = await requireExecutable(this.services);
    if (program === undefined) {
      return undefined;
    }
    if (onlyStatement && !program.canChooseStatements) {
      void vscode.window.showWarningMessage(
        vscode.l10n.t('This version of LUCK cannot run only one statement. Update LUCK, or run the whole file.')
      );
      return undefined;
    }
    if (mode === 'assistant' && !ensureSnippets(program)) {
      return undefined;
    }
    const stored = this.services.dataSource.get();
    const dataSource =
      stored !== undefined && isValidDataSource(stored) ? stored : await selectDataSource(this.services);
    if (dataSource === undefined) {
      return undefined;
    }
    const parameterFile = this.services.parameters.get(document.uri.fsPath);
    if (parameterFile !== undefined && !(await this.ensureParameters(parameterFile))) {
      return undefined;
    }
    // What is on the screen now is what runs, although it changes later. The editor has the cursor.
    const text = { document, version: document.version, program, dataSource, parameterFile };
    const cursor = cursorOf(document);
    try {
      if (mode === 'assistant') {
        return await this.runChosen(text, cursor);
      }
      // As the window of LUCK: a text with changes runs without saving the file of the user.
      return await withDocumentText(document, this.storageFolder, this.services, (source) => this.runText({ ...text, source }, mode, cursor));
    } catch {
      // The error is not logged: its text can hold the paths.
      this.services.log.error('Run: the text could not be prepared');
      void vscode.window.showErrorMessage(vscode.l10n.t('The run could not be started. Nothing was executed.'));
      return undefined;
    }
  }

  /** Asks for the assistant and for the values that it needs, and runs its text as any other one. */
  private async runChosen(
    text: Omit<RunRequest, 'source' | 'choice' | 'statement' | 'save' | 'assistant'>, cursor: vscode.Position | undefined
  ): Promise<RunOutcome | undefined> {
    const { document, program, dataSource } = text;
    const chosen = await chooseAssistant(program, this.services);
    if (chosen === undefined) {
      return undefined;
    }
    const usesTable = chosen.text.includes('{table}');
    const table = cursor === undefined ? '' : wordAt(document.lineAt(cursor.line).text, cursor.character);
    if (usesTable && table === '') {
      void vscode.window.showInformationMessage(vscode.l10n.t('Put the cursor on the name of a table, and choose the assistant again.'));
      return undefined;
    }
    let query: string | undefined = '';
    if (chosen.text.includes('{query}')) {
      query = await readStatementText({ program, document, dataSource, storageFolder: this.storageFolder }, this.services, this.reviews);
      if (query === undefined) {
        return undefined;
      }
    }
    const title = usesTable ? `${chosen.name}: ${table}` : chosen.name;
    return withTextFile(fillAssistant(chosen.text, { table, query }), 'assistant.sql', this.storageFolder, this.services, async (source) => {
      const values = await this.askAssistantValues(text, source, title);
      return values && this.runText({ ...text, source, parameterFile: undefined, assistant: { title, values } }, 'file', undefined);
    });
  }

  /** The values that the file already has for the parameters of an assistant; the user writes the other ones. */
  private async askAssistantValues(
    { document, program }: Pick<RunRequest, 'document' | 'program'>, source: string, title: string
  ): Promise<ReadonlyMap<string, string> | undefined> {
    const parameters = await readParameters(program, this.services, document.uri.fsPath, this.storageFolder, { source });
    if (parameters === undefined) {
      throw new Error('The parameters of the assistant are not known');
    }
    const values = new Map<string, string>();
    for (const { key, value, origin, missing, problem } of parameters) {
      if (!missing && problem === null) {
        if (value !== null && origin !== 'default') {
          values.set(key, value);
        }
        continue;
      }
      const written = await vscode.window.showInputBox({
        title: toDetail(title), prompt: vscode.l10n.t('Value of {0}', toDetail(key)), ignoreFocusOut: true,
        validateInput: (input) => (input.trim() === '' ? vscode.l10n.t('Write a value.') : undefined)
      });
      if (written === undefined) {
        return undefined;
      }
      values.set(key, written);
    }
    return values;
  }

  private async runText(
    text: Omit<RunRequest, 'choice' | 'statement' | 'save'>, mode: RunMode, cursor: vscode.Position | undefined
  ): Promise<RunOutcome | undefined> {
    const { document, program } = text;
    const reviewed = await this.review(text, mode === 'file' ? undefined : { cursor });
    if (reviewed === undefined) {
      return undefined;
    }
    let save: SaveRequest | undefined;
    if (mode === 'save' || mode === 'save-as') {
      save = await this.chooseTarget(document, mode === 'save-as', program);
      if (save === undefined) {
        return undefined;
      }
    }
    const request = { ...text, ...reviewed, save };
    const ended = await this.runWithProgress(request);
    // Nothing ran: the usual reason is a parameter without a value, which is written in its view. The ones of
    // an assistant are not there.
    const canAsk = program.canListParameters && request.assistant === undefined;
    if (ended?.outcome.kind !== 'refused' || !canAsk || !(await this.askForValues(request))) {
      ended?.tell();
    }
    return ended?.outcome;
  }

  /** Decides where the rows go. Without a folder of downloads, the user chooses. */
  private async chooseTarget(
    document: vscode.TextDocument, ask: boolean, { canProtectFormulas }: LuckProgram
  ): Promise<SaveRequest | undefined> {
    const forSpreadsheet = !ask && canProtectFormulas;
    const downloads = this.services.downloadsFolder();
    const hasDownloads = await stat(downloads).then((info) => info.isDirectory(), () => false);
    if (!ask && hasDownloads) {
      return { format: 'csv', forSpreadsheet };
    }
    const fileName = `${savedFileName(new Date())}.csv`;
    // VS Code asks before a file is replaced.
    const chosen = await vscode.window.showSaveDialog({
      title: vscode.l10n.t('Save every row of the query'),
      defaultUri: vscode.Uri.file(path.join(hasDownloads ? downloads : path.dirname(document.uri.fsPath), fileName)),
      filters: { CSV: ['csv'], Parquet: ['parquet'], NDJSON: ['ndjson'] }
    });
    if (chosen === undefined) {
      return undefined;
    }
    const extension = path.extname(chosen.fsPath).slice(1).toLowerCase();
    const format = savedFormats.find((known) => known === extension);
    if (format === undefined) {
      void vscode.window.showErrorMessage(vscode.l10n.t('The name of the file must end in .csv, .parquet or .ndjson. Nothing was executed.'));
      return undefined;
    }
    return { format, target: chosen.fsPath, forSpreadsheet: forSpreadsheet && format === 'csv' };
  }

  /**
   * Finds what will run and asks what the window of LUCK would ask. The hash that it returns makes
   * LUCK refuse a file that changed since then. Returns undefined when nothing has to run.
   */
  private async review(
    { document, source, program, dataSource, assistant }: Pick<RunRequest, 'document' | 'source' | 'program' | 'dataSource' | 'assistant'>,
    only: { readonly cursor: vscode.Position | undefined } | undefined
  ): Promise<Pick<RunRequest, 'choice' | 'statement'> | undefined> {
    if (!program.canChooseStatements) {
      return { choice: undefined, statement: undefined };
    }
    const names = [assistant === undefined ? toDetail(path.basename(source)) : runName(document, undefined, assistant), toDetail(dataSource)] as const;
    const list = await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Window, title: vscode.l10n.t('LUCK: reviewing the statements') },
      () => this.reviews.get(program, source, dataSource)
    );
    if (list === undefined) {
      if (only !== undefined) {
        void vscode.window.showErrorMessage(vscode.l10n.t('LUCK could not read the statements of {0}. Nothing was executed.', names[0]));
        return undefined;
      }
      return (await confirmWithoutReview(...names)) ? { choice: undefined, statement: undefined } : undefined;
    }
    let statement: ListedStatement | undefined;
    if (only !== undefined) {
      const { cursor } = only;
      statement = cursor && statementAt(list, { line: cursor.line + 1, column: cursor.character + 1 });
      if (statement === undefined) {
        void vscode.window.showInformationMessage(vscode.l10n.t('There is no statement where the cursor is.'));
        return undefined;
      }
    }
    const sourceName = list.dataSourceName === null ? names[1] : toDetail(list.dataSourceName);
    if (!(await confirmReview(list, statement === undefined ? list.statements : [statement], runName(document, statement, assistant), sourceName))) {
      return undefined;
    }
    return { choice: { sha256: list.sha256, numbers: statement && [statement.number] }, statement };
  }

  /** Takes the user to the values that are missing or not valid. Returns whether there are any. */
  private async askForValues({ document, source, program, choice }: RunRequest): Promise<boolean> {
    let parameters: SqlParameter[] | undefined;
    try {
      parameters = await readParameters(program, this.services, document.uri.fsPath, this.storageFolder, { choice, source });
    } catch {
      // The message of the refused run is shown instead.
      this.services.log.warn('Run: the parameters could not be read');
    }
    const pending = (parameters ?? []).filter(({ missing, problem }) => missing || problem !== null).map(({ key }) => key);
    const [first] = pending;
    if (first === undefined) {
      return false;
    }
    await this.showParameter(document, first);
    void vscode.window.showWarningMessage(
      vscode.l10n.t('Nothing was executed. Write these values in the LUCK panel and run again: {0}', toDetail(pending.join(', ')))
    );
    return true;
  }

  private runWithProgress(request: RunRequest): Thenable<EndedRun | undefined> {
    const { document, dataSource, parameterFile, statement, assistant } = request;
    const fileName = runName(document, statement, assistant);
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
    { document, source, version, program, dataSource, parameterFile, choice, statement, save, assistant }: RunRequest,
    token: vscode.CancellationToken
  ): Promise<EndedRun | undefined> {
    const { log, runner, results, diagnostics, edits } = this.services;
    const sqlFile = document.uri.fsPath;
    try {
      await pruneRunFolders(this.storageFolder);
    } catch {
      // A file of an old run can be open in another program; the next run tries again.
      log.warn('Run: some old files could not be deleted');
    }
    let files: RunFolder | undefined;
    let hasEnded = false;
    try {
      files = await createRunFolder(this.storageFolder);
      let usedFile = parameterFile;
      if (assistant !== undefined ? assistant.values.size > 0 : program.canListParameters && edits.get(sqlFile).size > 0) {
        const values = assistant?.values ?? (await readValues(program, this.services, sqlFile, { choice, source }));
        if (values === undefined) {
          throw new Error('The values of the parameters are not known');
        }
        usedFile = path.join(files.folder, 'values.sqlp');
        await writeValues(usedFile, values);
      }
      const args = buildRunArguments({
        sqlFile: source, dataSource, summaryFile: files.summaryFile, parameterFile: usedFile, stopOnInput: program.canStop, choice,
        output: {
          folder: files.outputFolder, format: save?.format ?? 'csv',
          // A saved query has every row.
          limit: save === undefined ? this.limitFor(program) : undefined,
          protectFormulas: save?.forSpreadsheet === true
        }
      });
      if (token.isCancellationRequested) {
        return undefined;
      }
      this.cancelled = false;
      diagnostics.clear(document.uri);
      let exit: CliExit;
      try {
        // The folder of the run, and not the one of the project, whose files could affect the program.
        this.active = runner.start({ executable: program.executable, args, cwd: files.folder, stopOnInput: program.canStop });
        exit = await this.active.finished;
        hasEnded = true;
      } finally {
        this.active = undefined;
        clearTimeout(this.forcedEndTimer);
      }
      const outcome = interpretRun(exit.code, await readSummary(files.summaryFile));
      // Neither the file, the data source nor the messages of LUCK: they can hold private data.
      log.info(`Run: ${outcome.kind}, exit code ${exit.code ?? 'none'}, statements ${outcome.statements.length}`);
      // The lines of an assistant are not the ones of the file.
      if (assistant === undefined && (outcome.kind === 'statement-failed' || outcome.kind === 'assertion-failed')) {
        diagnostics.show(document, version, outcome.statements);
      }
      const finished = { outcome, exit, fileName: assistant === undefined ? toDetail(path.basename(sqlFile)) : runName(document, undefined, assistant), dataSource, cancelled: this.cancelled };
      if (save !== undefined && outcome.kind === 'completed') {
        const saved = await this.keepFile(files, outcome.statements, save);
        return {
          outcome,
          tell: () => {
            void this.tellSaved(saved, runName(document, statement));
          }
        };
      }
      if (save === undefined) {
        await results.load(files, outcome.statements, readMaxRows(), assistant?.title);
      }
      return {
        outcome,
        tell: () => {
          showOutcome(finished);
        }
      };
    } catch {
      // The error is not logged: its text can hold the arguments.
      log.error(hasEnded ? 'Run: its result could not be read' : 'Run: the program could not be started');
      void vscode.window.showErrorMessage(
        hasEnded
          ? vscode.l10n.t('The run ended, but its result could not be read. Some statements may have been executed: check the database.')
          : vscode.l10n.t('The run could not be started. Nothing was executed.')
      );
      return undefined;
    } finally {
      // The rows are already in memory or in the file that the user asked for.
      if (files !== undefined) {
        await removeRunFolder(files.folder).catch(() => {
          log.warn('Run: its temporary files could not be deleted yet');
        });
      }
    }
  }

  /** Moves the rows to where the user wants them. Returns undefined when it was not possible. */
  private async keepFile(
    files: RunFolder, statements: readonly StatementResult[], { format, target, forSpreadsheet }: SaveRequest
  ): Promise<SavedQuery | undefined> {
    const [statement] = statements;
    const output = statement?.output ?? null;
    if (output === null) {
      return { file: undefined, rows: 0, forSpreadsheet: false };
    }
    try {
      if (!(await isSavedOutput(files.outputFolder, output, format))) {
        throw new Error('The file is not the one of the run');
      }
      const rows = statement?.rows ?? null;
      if (target === undefined) {
        return { file: await moveToFreeName(output, this.services.downloadsFolder(), savedFileName(new Date())), rows, forSpreadsheet };
      }
      await moveFile(output, target);
      return { file: target, rows, forSpreadsheet };
    } catch {
      this.services.log.error('Run: the file could not be saved');
      return undefined;
    }
  }

  private async tellSaved(saved: SavedQuery | undefined, name: string): Promise<void> {
    if (saved === undefined) {
      void vscode.window.showErrorMessage(vscode.l10n.t('LUCK ran {0}, but its rows could not be saved in that place.', name));
      return;
    }
    const { file, rows, forSpreadsheet } = saved;
    if (file === undefined) {
      void vscode.window.showInformationMessage(vscode.l10n.t('LUCK ran {0}. It has no rows to save.', name));
      return;
    }
    if (forSpreadsheet && !(await this.openSaved(file))) {
      // The message below has the button to open it.
      this.services.log.warn('Run: the saved file could not be opened');
    }
    const open = vscode.l10n.t('Open');
    const show = vscode.l10n.t('Show in Folder');
    const answer = await vscode.window.showInformationMessage(
      vscode.l10n.t('Saved {0} rows in {1}', rows ?? vscode.l10n.t('unknown'), toDetail(file)),
      ...(path.extname(file).toLowerCase() === '.parquet' ? [show] : [open, show])
    );
    if (answer === open) {
      await vscode.commands.executeCommand('vscode.open', vscode.Uri.file(file));
    } else if (answer === show) {
      await vscode.commands.executeCommand('revealFileInOS', vscode.Uri.file(file));
    }
  }

  private async openSaved(file: string): Promise<boolean> {
    try {
      return await this.services.openWithSystem(file);
    } catch {
      return false;
    }
  }

  /** The limit of the user, when the program has the option; if not, the user is told once. */
  private limitFor({ canLimit }: LuckProgram): number | undefined {
    if (canLimit) {
      return readMaxRows();
    }
    if (!this.toldNoLimit) {
      this.toldNoLimit = true;
      void vscode.window.showWarningMessage(
        vscode.l10n.t('This version of LUCK reads every row, also the ones that are not shown. Update LUCK to use the limit.')
      );
    }
    return undefined;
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
