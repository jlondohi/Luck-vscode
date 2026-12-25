import { randomBytes } from 'node:crypto';
import * as vscode from 'vscode';
import { readCsv, type CsvTable } from './csvReader';
import { describeReason, type RunResults, type SavedResult } from './runResults';

export const resultsViewId = 'luck.results';
/** Used only by the links of the view: they are not in the manifest, so the palette has no entry for them. */
const showCommand = 'luck.results.show';
const openCommand = 'luck.results.openFile';

const pageRows = 200;
const maxCellLength = 1000;

/** Every text of the page goes through here: the values and the names come from the database. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

function link(command: string, args: readonly number[], text: string, attributes = ''): string {
  const target = `command:${command}?${encodeURIComponent(JSON.stringify(args))}`;
  return `<a href="${escapeHtml(target)}"${attributes}>${escapeHtml(text)}</a>`;
}

function cell(text: string, isNumeric: boolean): string {
  const shown = text.length > maxCellLength ? `${text.slice(0, maxCellLength)}...` : text;
  return `<td${isNumeric ? ' class="number"' : ''} title="${escapeHtml(shown)}">${escapeHtml(shown)}</td>`;
}

const style = `
  body { display: flex; flex-direction: column; box-sizing: border-box; height: 100vh; margin: 0; padding: 0 8px 4px; color: var(--vscode-foreground); font-family: var(--vscode-font-family); font-size: var(--vscode-font-size); }
  nav { display: flex; flex-wrap: wrap; gap: 4px 12px; padding: 6px 0; }
  p, ul { margin: 4px 0; }
  a { color: var(--vscode-textLink-foreground); }
  a[aria-current] { color: var(--vscode-foreground); font-weight: bold; }
  a:focus-visible, div:focus-visible { outline: 1px solid var(--vscode-focusBorder); }
  .rows { flex: 1; overflow: auto; min-height: 6em; }
  table { border-collapse: separate; border-spacing: 0; font-family: var(--vscode-editor-font-family); font-size: var(--vscode-editor-font-size); }
  th, td { padding: 2px 8px; text-align: left; white-space: pre; max-width: 40ch; overflow: hidden; text-overflow: ellipsis;
    border-right: 1px solid var(--vscode-panel-border); border-bottom: 1px solid var(--vscode-panel-border); }
  thead th { position: sticky; top: 0; background: var(--vscode-panel-background, var(--vscode-editor-background)); }
  .number { text-align: right; }
  tbody th { font-weight: normal; color: var(--vscode-descriptionForeground); text-align: right; }`;

/**
 * Shows the rows of the last run in a table. The page has no scripts and loads nothing: the
 * extension writes it again for each change, and its links can only run the two commands above.
 */
export class ResultsView implements vscode.WebviewViewProvider, vscode.Disposable {
  private view: vscode.WebviewView | undefined;
  private saved: readonly SavedResult[] = [];
  private selected = 0;
  private page = 0;
  private table: CsvTable | undefined;
  /** Counts the changes, so that a slow read does not replace a later one. */
  private change = 0;
  private readonly subscriptions: vscode.Disposable;

  constructor(private readonly results: RunResults, private readonly log: vscode.LogOutputChannel) {
    this.subscriptions = vscode.Disposable.from(
      results.onDidChange(() => {
        void this.showRun();
      }),
      vscode.commands.registerCommand(showCommand, (index: unknown, page: unknown) => this.show(index, page)),
      vscode.commands.registerCommand(openCommand, (index: unknown) => this.openFile(index)),
      vscode.window.registerWebviewViewProvider(resultsViewId, this)
    );
  }

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    view.webview.options = { enableScripts: false, enableForms: false, enableCommandUris: [showCommand, openCommand], localResourceRoots: [] };
    view.onDidDispose(() => {
      this.view = undefined;
    });
    this.render();
  }

  dispose(): void {
    this.subscriptions.dispose();
  }

  /** Shows the first file of a run that has just ended, and leaves the focus where it is. */
  private async showRun(): Promise<void> {
    this.change += 1;
    const { change } = this;
    const saved = await this.results.files();
    if (change !== this.change) {
      return;
    }
    this.saved = saved;
    this.table = undefined;
    await this.show(0, 0);
    if (saved.length > 0) {
      await vscode.commands.executeCommand(`${resultsViewId}.focus`, { preserveFocus: true });
    }
  }

  private async show(index: unknown, page: unknown): Promise<void> {
    const result = this.saved[Number(index)];
    if (result === undefined && this.saved.length > 0) {
      // A link of the page never asks for it.
      return;
    }
    this.change += 1;
    const { change } = this;
    let table = result !== undefined && this.selected === index ? this.table : undefined;
    if (table === undefined && result !== undefined) {
      try {
        table = await readCsv(result.file, result.statement.separator);
      } catch {
        // Without the error, whose text has the path.
        this.log.warn('Results: a file could not be read');
      }
    }
    if (change !== this.change) {
      return;
    }
    this.selected = result === undefined ? 0 : Number(index);
    this.table = table;
    const lastPage = Math.max(0, Math.ceil((table?.rows.length ?? 0) / pageRows) - 1);
    this.page = Number.isInteger(page) ? Math.min(Math.max(Number(page), 0), lastPage) : 0;
    this.render();
  }

  private async openFile(index: unknown): Promise<void> {
    const result = this.saved[Number(index)];
    if (result !== undefined) {
      await this.results.openFile(result.file);
    }
  }

  private render(): void {
    if (this.view === undefined) {
      return;
    }
    const nonce = randomBytes(16).toString('hex');
    this.view.webview.html = `<!DOCTYPE html>
<html lang="${escapeHtml(vscode.env.language)}">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${nonce}';">
<title>LUCK</title>
<style nonce="${nonce}">${style}</style>
</head>
<body>${this.body()}</body>
</html>`;
  }

  private body(): string {
    const result = this.saved[this.selected];
    if (result === undefined) {
      return `<p>${escapeHtml(vscode.l10n.t('Run a SQL file to see its rows here.'))}</p>`;
    }
    const statements = this.saved.map(({ title, statement }, index) =>
      link(
        showCommand, [index, 0],
        statement.truncated ? vscode.l10n.t('{0}, partial', title) : title,
        index === this.selected ? ' aria-current="true"' : ''
      )
    );
    const notes = result.statement.warnings.map(({ column, textNumber }) =>
      `<li>${escapeHtml(vscode.l10n.t('Column {0}', column))}: ${escapeHtml(describeReason(textNumber))}</li>`
    );
    return `<nav aria-label="${escapeHtml(vscode.l10n.t('Results of the last run'))}">${statements.join('')}</nav>
${this.table === undefined ? `<p>${escapeHtml(vscode.l10n.t('The file of this result could not be read.'))}</p>` : this.tableBody(result, this.table)}
${notes.length === 0 ? '' : `<ul>${notes.join('')}</ul>`}`;
  }

  private tableBody({ title, rows, statement }: SavedResult, table: CsvTable): string {
    const first = this.page * pageRows;
    const shown = table.rows.slice(first, first + pageRows);
    const pages: string[] = [];
    if (this.page > 0) {
      pages.push(link(showCommand, [this.selected, this.page - 1], vscode.l10n.t('Previous rows')));
    }
    if (first + pageRows < table.rows.length) {
      pages.push(link(showCommand, [this.selected, this.page + 1], vscode.l10n.t('Next rows')));
    }
    const status = [rows];
    if (table.rows.length > pageRows) {
      status.push(vscode.l10n.t('Showing {0} to {1}.', first + 1, first + shown.length));
    }
    if (table.hasMore) {
      status.push(vscode.l10n.t('The table has only the first {0} rows of the file.', table.rows.length));
    }
    const header = table.columns.map((name) => `<th scope="col" title="${escapeHtml(name)}">${escapeHtml(name)}</th>`);
    const lines = shown.map((values, index) => `<tr><th scope="row">${first + index + 1}</th>${values.map((value, column) => cell(value, statement.columns?.[column]?.numeric === true)).join('')}</tr>`);
    return `<nav aria-label="${escapeHtml(vscode.l10n.t('Rows'))}"><span>${escapeHtml(status.filter((text) => text !== '').join(' · '))}</span>${pages.join('')}${link(openCommand, [this.selected], vscode.l10n.t('Open the CSV file'))}</nav>
<div class="rows" tabindex="0" role="region" aria-label="${escapeHtml(title)}">
<table><thead><tr><th scope="col">${escapeHtml(vscode.l10n.t('Row'))}</th>${header.join('')}</tr></thead>
<tbody>${lines.join('\n')}</tbody></table></div>`;
  }
}
