/** A data source of the system, as the command line lists it. */
export interface DataSource {
  readonly name: string;
  readonly driver: string;
}

const requiredOptions = [
  '--silent', '--path', '--dsn', '--summary', '--params-file', '--output', '--format', '--list-dsn'
];

/**
 * Decodes the console output. LUCK writes it in the code page of the system on Windows, so
 * text that is not UTF-8 is read as windows-1252, the most common one.
 */
export function decodeConsole(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

/** Reads the list of data sources: only the lines with a tab name one. */
export function parseDataSources(text: string): DataSource[] {
  const sources: DataSource[] = [];
  for (const line of text.split(/\r?\n/)) {
    const tab = line.indexOf('\t');
    if (tab > 0) {
      sources.push({ name: line.slice(0, tab), driver: line.slice(tab + 1).trim() });
    }
  }
  return sources;
}

function hasOption(helpText: string, option: string): boolean {
  return new RegExp(`${option}(?![\\w-])`).test(helpText);
}

/** Tells whether the help of a program names every option that the extension needs. */
export function hasRequiredOptions(helpText: string): boolean {
  return requiredOptions.every((option) => hasOption(helpText, option));
}

/** Tells whether a program can tell its version and the one of its contract. */
export function hasVersionOption(helpText: string): boolean {
  return hasOption(helpText, '--version');
}

/** Tells whether a program can limit the rows that it saves: older versions cannot. */
export function hasLimitOption(helpText: string): boolean {
  return hasOption(helpText, '--limit');
}

/** Tells whether a program can list the parameters of a file, and read their values from JSON. */
export function hasParameterOption(helpText: string): boolean {
  return hasOption(helpText, '--list-params');
}

/** Tells whether a program can list the statements of a file, review them and run only some. */
export function hasStatementOptions(helpText: string): boolean {
  return ['--list-statements', '--statements', '--expect-sha256'].every((option) => hasOption(helpText, option));
}

/** Tells whether a program can protect the texts of a CSV that a spreadsheet would run as a formula. */
export function hasProtectOption(helpText: string): boolean {
  return hasOption(helpText, '--protect-formulas');
}

/** Tells whether a program can list the templates and the assistants of the person. */
export function hasSnippetOption(helpText: string): boolean {
  return hasOption(helpText, '--list-snippets');
}

/** Tells whether a program can open a text in a new tab of its window. */
export function hasNewTabOption(helpText: string): boolean {
  return hasOption(helpText, '--new-tab-from-stdin');
}

/** Tells whether a program can be asked to stop through its standard input. */
export function hasStopOption(helpText: string): boolean {
  return hasOption(helpText, '--stop-on-stdin');
}
