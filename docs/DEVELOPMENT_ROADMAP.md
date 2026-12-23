# Development roadmap

Pending and completed work. Identifiers (`VSC-` and three digits) are used only here and in the local log.

Status: PENDING, IN PROGRESS, IMPLEMENTED (tests incomplete), VERIFIED (completion criteria run), DISCARDED.

| ID | Task | Depends on | Status |
|---|---|---|---|
| VSC-001 | Foundation: structure, tools, tests and documentation | | VERIFIED |
| VSC-002 | Command line adapter and summary parser | Contract with LUCK | IMPLEMENTED (unit tests pass on Linux; the last changes were not run on Windows) |
| VSC-003 | Selection of the executable and the data source | VSC-002 | IMPLEMENTED (unit tests pass on Linux; the trusted and restricted suites were not run) |
| VSC-004 | Run the active SQL file | VSC-002, VSC-003 | PENDING |
| VSC-005 | Results and diagnostics | VSC-004 | PENDING |
| VSC-006 | Integration tests, simulated and with the real command line | VSC-005 | PENDING |
| VSC-007 | Local VSIX package | VSC-006 | PENDING |
| VSC-008 | Decide the license, the publisher and the icon before any publication | | PENDING |
| VSC-009 | Moderate advisories of `minimatch`, used by development tools only | New versions of `mocha` and `@vscode/vsce` | PENDING |
| VSC-010 | The launcher of the extension tests disables Workspace Trust and downloads the latest VS Code | | IN PROGRESS (rewritten, not run) |

## Completion criteria

- **VSC-001:** compile, lint, unit tests and activation in the Extension Development Host pass.
- **VSC-002:** tests of arguments, Unicode, spaces, exit codes, and a valid, missing and corrupt summary.
- **VSC-003:** a workspace cannot replace the executable; nothing runs without trust.
- **VSC-004:** only a saved file runs, on explicit request; outputs of each run are isolated.
- **VSC-005:** unsafe paths are not opened; diagnostics disappear when the document changes.
- **VSC-006:** results recorded per platform, separating simulated and real runs.
- **VSC-007:** the content of the package is reviewed and it activates in an isolated profile.
- **VSC-010:** a fixed version is used, and the trusted and restricted suites both pass with the trust enabled.
