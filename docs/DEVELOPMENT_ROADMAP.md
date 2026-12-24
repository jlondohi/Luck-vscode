# Development roadmap

Pending and completed work. Identifiers (`VSC-` and three digits) are used only here and in the local log.

Status: PENDING, IN PROGRESS, IMPLEMENTED (tests incomplete), VERIFIED (completion criteria run), DISCARDED.

| ID | Task | Depends on | Status |
|---|---|---|---|
| VSC-001 | Foundation: structure, tools, tests and documentation | | VERIFIED |
| VSC-002 | Command line adapter and summary parser | Contract with LUCK | VERIFIED (unit tests pass on Windows and Linux) |
| VSC-003 | Selection of the executable and the data source | VSC-002 | VERIFIED (unit tests pass on Windows and Linux, and so do the trusted and restricted suites) |
| VSC-004 | Run the active SQL file | VSC-002, VSC-003 | VERIFIED (simulated command line, on Windows and Linux) |
| VSC-005 | Results and diagnostics | VSC-004 | VERIFIED (simulated command line, on Windows and Linux) |
| VSC-006 | Integration tests, simulated and with the real command line | VSC-005 | IN PROGRESS (simulated: pass on Windows and Linux; real command line: pass on Windows, not run on Linux) |
| VSC-007 | Local VSIX package | VSC-006 (done before its tests on Linux with the real command line) | VERIFIED (Windows and Linux) |
| VSC-008 | Decide the license, the publisher and the icon before any publication | | PENDING |
| VSC-009 | Moderate advisories of `minimatch`, used by development tools only | New versions of `mocha` and `@vscode/vsce` | PENDING |
| VSC-010 | The launcher of the extension tests disables Workspace Trust and downloads the latest VS Code | | VERIFIED (both suites pass on Windows and Linux) |
| VSC-011 | Choose the parameter file (`.sqlp`) of a run: a file with parameters is refused without it | VSC-004 | VERIFIED (simulated command line, on Windows and Linux) |
| VSC-012 | Show the column warnings of the summary: columns of numbers saved as text | VSC-005 | VERIFIED (simulated command line, on Windows and Linux) |

## Completion criteria

- **VSC-001:** compile, lint, unit tests and activation in the Extension Development Host pass.
- **VSC-002:** tests of arguments, Unicode, spaces, exit codes, and a valid, missing and corrupt summary.
- **VSC-003:** a workspace cannot replace the executable; nothing runs without trust.
- **VSC-004:** only a saved file runs, on explicit request; outputs of each run are isolated.
- **VSC-005:** unsafe paths are not opened; diagnostics disappear when the document changes.
- **VSC-006:** results recorded per platform, separating simulated and real runs.
- **VSC-007:** the content of the package is reviewed and it activates in an isolated profile.
- **VSC-010:** a fixed version is used, and the trusted and restricted suites both pass with the trust enabled.
- **VSC-011:** the user chooses the file explicitly, and its content is never logged.
- **VSC-012:** a run with warnings names the affected columns, without relying only on color or an icon.
