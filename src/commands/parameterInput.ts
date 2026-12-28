import * as vscode from 'vscode';
import type { SqlParameter } from '../summary/parameterList';

const maxLineLength = 200;

/** One line, because a value or the text of a parameter can have several. */
export function toLine(text: string): string {
  const line = text.replace(/\s+/g, ' ');
  return line.length > maxLineLength ? `${line.slice(0, maxLineLength)}...` : line;
}

/** Asks for the value of a parameter; undefined when the user closes the box. */
export async function askForValue(parameter: SqlParameter): Promise<string | undefined> {
  const { key, type, value, origin, defaultValue, problem } = parameter;
  const hints = [
    ...(problem === null ? [] : [vscode.l10n.t('The value is not valid: {0}.', toLine(problem))]),
    type === null ? vscode.l10n.t('The value is written in the query as it is.') : vscode.l10n.t('Type: {0}.', type),
    ...(defaultValue === null ? [] : [vscode.l10n.t('Leave it empty to use {0}.', defaultValue)])
  ];
  return vscode.window.showInputBox({
    title: vscode.l10n.t('Value of {0}', toLine(key)),
    prompt: hints.join(' '),
    value: origin === 'default' ? '' : (value ?? ''),
    ignoreFocusOut: true
  });
}
