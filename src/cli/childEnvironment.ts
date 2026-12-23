/** What LUCK, the system and the ODBC drivers read on Windows, where names ignore the case. */
const windowsVariables = [
  'SYSTEMROOT', 'PATH', 'TEMP', 'TMP',
  'USERPROFILE', 'HOMEDRIVE', 'HOMEPATH', 'APPDATA', 'LOCALAPPDATA', 'PROGRAMDATA'
];

/** The same on Linux. */
const linuxVariables = [
  'HOME', 'PATH', 'TMPDIR', 'XDG_DATA_HOME',
  'LANG', 'LC_ALL', 'LC_CTYPE', 'LC_NUMERIC',
  'ODBCINI', 'ODBCSYSINI', 'LD_LIBRARY_PATH', 'KRB5CCNAME', 'KRB5_CONFIG'
];

/** Variables that change how VS Code and Node.js start: they are never passed on. */
const refusedVariables = /^(ELECTRON_|VSCODE_|NODE_)/i;

/**
 * Returns the environment for the program: only the variables of the contract and the ones
 * that the user added. The rest can hold secrets that LUCK does not need, such as tokens.
 */
export function childEnvironment(
  source: NodeJS.ProcessEnv,
  platform: NodeJS.Platform,
  extraVariables: readonly string[] = []
): NodeJS.ProcessEnv {
  const normalize = (name: string): string => (platform === 'win32' ? name.toUpperCase() : name);
  const allowed = new Set(
    [...(platform === 'win32' ? windowsVariables : linuxVariables), ...extraVariables].map(normalize)
  );
  return Object.fromEntries(
    Object.entries(source).filter(([name]) => allowed.has(normalize(name)) && !refusedVariables.test(name))
  );
}
