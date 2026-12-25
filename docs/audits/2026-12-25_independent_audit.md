# Independent audit, 2026-12-25

Commit reviewed: `b15dae5` (`release/0.1.0`). Written before reading any earlier review. The findings are numbered in
the [consolidated audit](2026-12-25_consolidated_audit.md), which has the evidence, the priority and the status of each.

## What was run

| Check | Platform | Result |
|---|---|---|
| Lint, compile, 63 unit tests, trusted suite (18), restricted suite (3), VS Code 1.151.1 | Windows | Passed |
| The same, clean copy with `npm ci` | Ubuntu 26.04 in WSL, `xvfb` | Passed |
| Trusted (18) and restricted (3) suites on VS Code 1.120.0, the lowest version declared | Windows | Passed |
| Package suite (4) | Windows | Passed |
| Real command line (build `f16b993`), development data source, no tables | Windows | First run: 4 of 6 failed, all with `not-connected`. Same code repeated: 6 of 6 passed |
| Real command line | Linux | Not run: there is no driver or Linux build of LUCK |

The failures of the first real run are attributed to the connection, because nothing changed between both runs. The
cause in the server was not established.

## Conclusions by area

- **Architecture:** clear layers. `src/cli/` and `src/summary/` do not import `vscode`, and ESLint enforces it.
- **Code quality:** strict TypeScript, no disabled rules, no pending markers in the code.
- **Security:** trust is checked in the commands and again before each process; no shell; a workspace cannot choose the
  program; the paths of a summary are checked before the disk is touched. Gap: file names reach notifications unescaped.
- **Business logic:** exit codes and summary follow contract 1.0.1. Gap: codes 2 and 3 are believed even when the summary
  lists executed statements.
- **Data and privacy:** there is no database or schema. The rows of the last runs are kept on the disk, which the README
  does not say, and one folder in use stops the deletion of every older one.
- **Error handling:** explicit. Gap: the offer to force the end is lost when it is dismissed.
- **User experience:** native components, English and Spanish complete. Gap: after a restart, the first run uses the
  remembered data source before the status bar has shown it.
- **Performance and scale:** the extension starts one process and streams nothing. The contract has no limit of rows, so
  a large query can fill the disk.
- **Dependencies:** none at run time. Four moderate advisories in development tools; one development dependency is unused.
- **Tests:** good coverage of the logic. The dialogs, the cancel button and the forced end have no automatic test.
- **Documentation:** accurate, but the guide does not say how to get the VS Code of the tests on a new computer.
- **Production:** not ready to publish: license, publisher and icon are undecided, and there is no user guide.
