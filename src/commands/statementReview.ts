import * as path from 'node:path';
import * as vscode from 'vscode';
import { buildStatementArguments } from '../cli/cliArguments';
import { decodeConsole } from '../cli/cliOutput';
import { parseStatementList, type ListedStatement, type StatementList } from '../summary/statementList';
import type { LuckProgram } from './executableCommands';
import type { CommandServices } from './services';

const listTimeoutMs = 30_000;
/** A message has to fit in the screen; the rest is counted. */
const maxLines = 12;

/** Asks LUCK for the statements of a file and for what its window would ask. Nothing is connected. */
export async function readStatements(
  program: LuckProgram, services: CommandServices, sqlFile: string, dataSource: string
): Promise<StatementList | undefined> {
  try {
    const exit = await services.runner.start({
      executable: program.executable,
      args: buildStatementArguments(sqlFile, dataSource),
      cwd: path.dirname(program.executable),
      timeoutMs: listTimeoutMs
    }).finished;
    return exit.code === 0 ? parseStatementList(decodeConsole(exit.stdout)) : undefined;
  } catch {
    // Without the error, whose text can have the paths.
    services.log.warn('Review: the statements could not be read');
    return undefined;
  }
}

function describeRule(rule: string): string {
  switch (rule) {
    case 'dml-without-where':
      return vscode.l10n.t('UPDATE or DELETE without WHERE changes every row of the table.');
    case 'drop-or-truncate':
      return vscode.l10n.t('DROP or TRUNCATE removes a table or all its rows.');
    case 'join-without-condition':
      return vscode.l10n.t('JOIN without ON or USING combines every row with every row.');
    case 'select-star':
      return vscode.l10n.t('SELECT * reads every column.');
    default:
      return vscode.l10n.t('The review of LUCK found a possible mistake.');
  }
}

/** What has to be asked before these statements run; empty when nothing has. */
export function reviewLines(list: StatementList, chosen: readonly ListedStatement[]): string[] {
  const lines: string[] = [];
  for (const { textStart, findings, changesData } of chosen) {
    if (list.confirmChanges && changesData) {
      lines.push(vscode.l10n.t('Line {0}: it may change data.', textStart.line));
    }
    if (list.askFindings) {
      lines.push(...findings.map((rule) => vscode.l10n.t('Line {0}: {1}', textStart.line, describeRule(rule))));
    }
  }
  return lines;
}

/** Asks with "do not run" as the default answer: Enter or Escape never run anything. */
async function confirm(message: string, detail: string): Promise<boolean> {
  const run = vscode.l10n.t('Run Anyway');
  const answer = await vscode.window.showWarningMessage(message, { modal: true, detail }, vscode.l10n.t('Do Not Run'), run);
  return answer === run;
}

/**
 * Asks what the window of LUCK would ask before running these statements. It is a help for the
 * person: it does not replace the permissions of the database.
 */
export async function confirmReview(
  list: StatementList, chosen: readonly ListedStatement[], fileName: string, dataSource: string
): Promise<boolean> {
  const lines = reviewLines(list, chosen);
  if (lines.length === 0) {
    return true;
  }
  const shown = lines.slice(0, maxLines);
  if (lines.length > maxLines) {
    shown.push(vscode.l10n.t('And {0} more.', lines.length - maxLines));
  }
  if (list.confirmChanges && chosen.some(({ changesData }) => changesData)) {
    shown.unshift(vscode.l10n.t('Your organization asks for a confirmation before changing data in this data source.'), '');
  }
  return confirm(vscode.l10n.t('Run {0} on {1}?', fileName, dataSource), shown.join('\n'));
}

/** The review is not known: the person decides, and by default nothing runs. */
export async function confirmWithoutReview(fileName: string, dataSource: string): Promise<boolean> {
  return confirm(
    vscode.l10n.t('Run {0} on {1}?', fileName, dataSource),
    vscode.l10n.t('LUCK could not review its statements, so risky ones would not be noticed.')
  );
}
