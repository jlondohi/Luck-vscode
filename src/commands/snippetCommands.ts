import * as path from 'node:path';
import * as vscode from 'vscode';
import { snippetArguments } from '../cli/cliArguments';
import { decodeConsole } from '../cli/cliOutput';
import { toLabel } from '../results/runResults';
import { parseSnippetList, type Assistant, type SnippetList, type Template } from '../summary/snippetList';
import { ensureTrusted, requireExecutable, type LuckProgram } from './executableCommands';
import type { CommandServices } from './services';
import { requireSqlDocument } from './sqlDocument';

const listTimeoutMs = 30_000;
const maxDetailLength = 200;

/** Tells whether LUCK can list its templates and assistants, and explains it when it cannot. */
export function ensureSnippets(program: LuckProgram): boolean {
  if (!program.canListSnippets) {
    void vscode.window.showWarningMessage(
      vscode.l10n.t('To use the templates and the assistants of LUCK here, update LUCK to version 1.4.0 or later.')
    );
    return false;
  }
  return true;
}

/** Asks LUCK for the list each time: the person can change it in LUCK at any moment. */
async function readSnippets({ executable }: LuckProgram, services: CommandServices): Promise<SnippetList | undefined> {
  try {
    const exit = await services.runner.start({
      executable, args: snippetArguments, cwd: path.dirname(executable), timeoutMs: listTimeoutMs
    }).finished;
    return exit.code === 0 ? parseSnippetList(decodeConsole(exit.stdout)) : undefined;
  } catch {
    // The caller tells it to the user; the error can hold the paths.
    return undefined;
  }
}

/** Shows some items of the list of LUCK. Returns undefined when nothing is chosen or there is nothing to choose. */
export async function chooseSnippet<T extends Template>(
  program: LuckProgram, services: CommandServices, title: string, select: (list: SnippetList) => readonly T[]
): Promise<T | undefined> {
  const list = await vscode.window.withProgress(
    { location: vscode.ProgressLocation.Window, title: vscode.l10n.t('LUCK: reading the templates and the assistants') },
    () => readSnippets(program, services)
  );
  if (list === undefined) {
    services.log.warn('Snippets: the list could not be read');
    void vscode.window.showErrorMessage(vscode.l10n.t('LUCK could not give its templates and assistants.'));
    return undefined;
  }
  const items = select(list).map((snippet) => {
    const line = snippet.text.replace(/\s+/g, ' ').trim();
    return { snippet, label: toLabel(snippet.name), detail: toLabel(line.length > maxDetailLength ? `${line.slice(0, maxDetailLength)}...` : line) };
  });
  if (items.length === 0) {
    void vscode.window.showInformationMessage(vscode.l10n.t('There is nothing to choose. The list is changed in the settings of LUCK.'));
    return undefined;
  }
  return (await vscode.window.showQuickPick(items, { title, matchOnDetail: true }))?.snippet;
}

/** Lets the user choose an assistant whose text runs as it is; the special ones only work in LUCK. */
export async function chooseAssistant(program: LuckProgram, services: CommandServices): Promise<Assistant | undefined> {
  return chooseSnippet(program, services, vscode.l10n.t('Run an assistant of LUCK'), ({ assistants }) =>
    assistants.filter(({ kind }) => kind === 'query')
  );
}

/** Writes a template of LUCK at the cursor, in place of the selection. Returns whether it was written. */
export async function insertTemplate(services: CommandServices, target?: unknown): Promise<boolean> {
  if (!ensureTrusted()) {
    return false;
  }
  const document = requireSqlDocument(target);
  if (document === undefined) {
    return false;
  }
  const program = await requireExecutable(services);
  if (program === undefined || !ensureSnippets(program)) {
    return false;
  }
  const template = await chooseSnippet(program, services, vscode.l10n.t('Insert a template of LUCK'), ({ templates }) => templates);
  if (template === undefined) {
    return false;
  }
  // Shown again, because the list took the focus and the person goes on writing here.
  const column = vscode.window.visibleTextEditors.find((item) => item.document === document)?.viewColumn;
  const editor = await vscode.window.showTextDocument(document, column === undefined ? {} : { viewColumn: column });
  return editor.edit((edit) => {
    edit.replace(editor.selection, template.text);
  });
}
