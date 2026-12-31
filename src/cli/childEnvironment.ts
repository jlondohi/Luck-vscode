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

/** What a program with a window needs besides: the user, the folders of the programs and the screen. */
const windowVariables: Readonly<Record<'win32' | 'other', readonly string[]>> = {
  win32: [
    'USERNAME', 'USERDOMAIN', 'WINDIR', 'SYSTEMDRIVE', 'COMSPEC', 'PATHEXT', 'PUBLIC', 'ALLUSERSPROFILE',
    'PROGRAMFILES', 'PROGRAMFILES(X86)', 'PROGRAMW6432', 'COMMONPROGRAMFILES', 'COMMONPROGRAMFILES(X86)', 'COMMONPROGRAMW6432'
  ],
  other: [
    'USER', 'LOGNAME', 'SHELL', 'LANGUAGE', 'LC_MESSAGES', 'DISPLAY', 'WAYLAND_DISPLAY', 'XAUTHORITY',
    'XDG_RUNTIME_DIR', 'XDG_SESSION_TYPE', 'XDG_CURRENT_DESKTOP', 'XDG_CONFIG_HOME', 'XDG_CACHE_HOME', 'XDG_DATA_DIRS', 'XDG_CONFIG_DIRS',
    'DBUS_SESSION_BUS_ADDRESS', 'QT_QPA_PLATFORM', 'QT_SCALE_FACTOR', 'QT_IM_MODULE', 'XMODIFIERS'
  ]
};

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

/** The environment for the window of LUCK, with the same rule: only names that it is known to need. */
export function windowEnvironment(
  source: NodeJS.ProcessEnv,
  platform: NodeJS.Platform,
  extraVariables: readonly string[] = []
): NodeJS.ProcessEnv {
  return childEnvironment(source, platform, [...windowVariables[platform === 'win32' ? 'win32' : 'other'], ...extraVariables]);
}
