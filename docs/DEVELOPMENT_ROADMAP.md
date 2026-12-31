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
| VSC-006 | Integration tests, simulated and with the real command line | VSC-005 | VERIFIED (simulated and real command line, on Windows and Linux; on Linux with a local build of LUCK and the driver in a temporary folder) |
| VSC-007 | Local VSIX package | VSC-006 (done before its tests on Linux with the real command line) | VERIFIED (Windows and Linux) |
| VSC-008 | Decide the license, the publisher and the icon before any publication | | VERIFIED ("Luck - SQL Runner", GPL v3 or later, `JulianDLondono.luck-vscode`, the logo of LUCK; publisher registered by the developer) |
| VSC-009 | Moderate advisories of `minimatch` and `glob`, used by development tools only | New versions of `mocha` and `@vscode/vsce` (none on 2026-12-31) | IN PROGRESS (corrected in ESLint; the ones of `mocha` and `@vscode/vsce` remain) |
| VSC-010 | The launcher of the extension tests disables Workspace Trust and downloads the latest VS Code | | VERIFIED (both suites pass on Windows and Linux) |
| VSC-011 | Choose the parameter file (`.sqlp`) of a run: a file with parameters is refused without it | VSC-004 | VERIFIED (simulated command line, on Windows and Linux) |
| VSC-012 | Show the column warnings of the summary: columns of numbers saved as text | VSC-005 | VERIFIED (simulated command line, on Windows and Linux) |
| VSC-013 | Correct the defects of the [audit of 2026-12-25](audits/2026-12-25_consolidated_audit.md): AUD-02 to AUD-07 | VSC-005 | VERIFIED (simulated on Windows and Linux, real command line on Windows) |
| VSC-014 | Show the data source before the first run after a restart (AUD-01) | Decision of 2026-12-25: activate when a `.sql` file opens | VERIFIED (Windows and Linux) |
| VSC-015 | Run the tests on the lowest version of VS Code (AUD-10) | | VERIFIED (Windows and Linux) |
| VSC-016 | Guides for users and for a new computer (AUD-08, AUD-09) | | IMPLEMENTED (to be followed in the final check of 0.2.0) |
| VSC-017 | Remove the unused `@vscode/test-electron` (AUD-11) | | VERIFIED (Windows and Linux) |
| VSC-018 | Limit the saved rows (AUD-12), with a setting of 10,000 by default | An option in the contract with LUCK: request VSCODE-20261225-001, closed; users get it with version 1.3.0 of LUCK | VERIFIED (simulated and real command line, on Windows and Linux) |
| VSC-019 | Automatic tests of the dialogs (AUD-13) | | VERIFIED (Windows and Linux) |
| VSC-020 | Check the scripts with ESLint (AUD-17) | | VERIFIED |
| VSC-021 | Confirm a cancellation on Windows: today the program is ended and its result is unknown | An option of LUCK: request VSCODE-20261225-002 | VERIFIED (simulated and real command line, on Windows and Linux) |
| VSC-022 | The run command uses the active editor, which is the log while the log has the focus: it must use the file of its button | | VERIFIED (simulated command line, on Windows and Linux) |
| VSC-023 | Show the results as a table inside the window | Webview approved on 2026-12-25; request VSCODE-20261225-004 | VERIFIED (checked by hand by the developer on Windows, with the keyboard and Narrator) |
| VSC-024 | Show the parameters of the active file, asking LUCK for them, and edit their values | Design approved on 2026-12-25; request VSCODE-20261225-003 | VERIFIED (Windows and Linux; checked by hand by the developer on Windows) |
| VSC-025 | Run the file with F10, as in the window of LUCK | | VERIFIED (condition tested on Windows and Linux; the key pressed in a window of VS Code on Windows) |
| VSC-026 | Images of the table and the parameters for the Marketplace, with invented data | Seen in the Marketplace only when `main` has them | VERIFIED (seen in the page of version 0.1.0) |
| VSC-027 | Ask for the values that a run needs, instead of only telling the error | VSC-024 | VERIFIED (simulated and real command line on Windows) |
| VSC-028 | Look for the program of LUCK in the usual folders and offer it | | VERIFIED (Windows and Linux) |
| VSC-029 | Guide of the first use, in the welcome page of VS Code | | VERIFIED (seen in English and Spanish on Windows) |
| VSC-030 | Run one statement, and ask before risky queries or on a data source that needs a confirmation, as the window of LUCK | An option of LUCK: request VSCODE-20261228-001 | VERIFIED (simulated and real command line, on Windows and Linux; the confirmation of an organization, only simulated) |
| VSC-031 | Show the results without leaving files, on the right, and save a query only when asked (F5 and Shift+F5) | | VERIFIED (simulated and real command line, on Windows and Linux) |
| VSC-032 | Form to write the parameters inside their view, up to date with the text that is not saved | VSC-024 | VERIFIED (simulated and real command line, on Windows and Linux; not with a screen reader) |
| VSC-033 | Review the statements in the background, so that a run does not wait for it | VSC-030 | VERIFIED (simulated and real command line, on Windows and Linux) |
| VSC-034 | Session mode: one LUCK process for the lists and the runs | Request VSCODE-20261229-002, for version 1.4.0 of LUCK | PENDING |
| VSC-035 | Manual in English and Spanish, basic files of the repository and preparation of the wiki | | VERIFIED (published with version 0.1.0) |
| VSC-036 | Run the simulated suites in GitHub Actions | | VERIFIED (first run passed on Windows and Linux, also on the lowest version of VS Code) |
| VSC-037 | Publish version 0.1.0 together with LUCK 1.3.0 | LUCK 1.3.0, and the authorization of each step | VERIFIED (installed from the Marketplace in a normal VS Code on Windows, with LUCK 1.3.0) |
| VSC-038 | Run the text of the editor without asking to save it | | VERIFIED (simulated and real command line, on Windows and Linux) |
| VSC-039 | Tell the installed version of LUCK, and refuse an incompatible contract | Request VSCODE-20261229-004, for version 1.4.0 of LUCK | VERIFIED (simulated, and with a local build of LUCK, on Windows and Linux) |
| VSC-040 | Publish in the Marketplace from GitHub, without a stored credential | VSC-037, and the policy that the developer creates in the page of the publisher | IMPLEMENTED (checked with the release 0.1.0 without uploading; its first upload is the next version) |
| VSC-041 | Save a query (F5) with the same format as LUCK: name, separator and content of the file | Request VSCODE-20261231-002, for version 1.4.0 of LUCK; the name does not depend on it | VERIFIED (on Windows and Linux with a local build of LUCK; the file opened in Excel on Windows) |
| VSC-042 | Menu of LUCK in the editor, with more options: open the file in LUCK, and open the query in LUCK | Requests VSCODE-20261231-001 and 003, for version 1.4.0 of LUCK | IMPLEMENTED (verified on Windows with a local build of LUCK; the Linux one is pending) |
| VSC-043 | Templates of LUCK in that menu | VSC-042, and request VSCODE-20261231-004, for version 1.4.0 of LUCK | IMPLEMENTED (verified on Windows with a local build of LUCK; the Linux one is pending) |
| VSC-044 | Assistants of LUCK in that menu | VSC-042, and request VSCODE-20261231-004, for version 1.4.0 of LUCK | IMPLEMENTED (verified on Windows with a local build of LUCK; the Linux one is pending) |

## Order of the open tasks

1. High: none.
2. Before publishing 0.2.0: VSC-016, with the final check below. VSC-040 is completed with that publication.
3. Low: VSC-009. VSC-034 waits for the next version of LUCK.

## Final check of 0.2.0

The developer does it once, on an empty computer, with the package that is going to be published and the published LUCK. Each
check that only a person can do adds its line here when its change is integrated; the rest is verified with each change.

- [ ] VSC-016: install LUCK, the driver and the extension, and run the first file, only with the manual.
- [ ] VSC-042: with LUCK of the Microsoft Store, the menu **LUCK** opens the file, with LUCK closed and open.
- [ ] The form of the parameters is filled only with the keyboard and Narrator.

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
- **VSC-013:** each corrected defect has a test, except AUD-06, and every suite passes.
- **VSC-014:** opening a `.sql` file shows the data source, and no process starts.
- **VSC-015:** the trusted and restricted suites pass on the lowest version of `engines.vscode`, on Windows and Linux.
- **VSC-016:** the steps are followed on a computer without the tools.
- **VSC-017:** `npm ci` and every suite pass without it.
- **VSC-018:** a run over the limit says that rows are missing.
- **VSC-019:** each dialog has a test of acceptance and one of rejection.
- **VSC-020:** `npm run lint` checks `scripts/`.
- **VSC-021:** on Windows, a cancelled run ends as cancelled, with its executed statements, using the real command line.
- **VSC-022:** the button always runs the file of the editor where it is, with a test.
- **VSC-023:** the rows of a run are read in a table with the keyboard and a screen reader, without running any content of them.
- **VSC-024:** the view has the parameters that LUCK finds, tells the missing ones before a run, and never logs a value.
- **VSC-025:** the key works only in the editor of a `.sql` file, in a trusted workspace and not while debugging.
- **VSC-026:** the images are seen in the page of the Marketplace, and have no private data.
- **VSC-027:** a run with a missing value asks for it and runs; without an answer, nothing runs and the reason is told.
- **VSC-028:** the programs found are offered, none is started or saved before the user chooses it, and none is of the project.
- **VSC-029:** the guide opens in English and Spanish, and its buttons run commands that exist.
- **VSC-030:** the statement of the cursor is the one that the window would run, and the same warnings are asked, with "No" as the default answer.
- **VSC-031:** no file of a run is left, also after a failure or a forced end; a saved query has every row and replaces no file without asking.
- **VSC-032:** a value is written in the view, which follows the text while it is written and leaves no copy of it.
- **VSC-033:** the second run of a file that did not change starts LUCK only once.
- **VSC-034:** a run costs little more than the query, and no process is left when the window closes.
- **VSC-035:** the wiki of GitHub has the pages of the manual, and GitHub finds every basic file in `main`.
- **VSC-036:** each push runs lint and the simulated suites on Windows and Linux, without secrets.
- **VSC-037:** the version is installed from the Marketplace in a normal VS Code and runs a file with the published LUCK.
- **VSC-038:** the text of the screen runs, the file of the user does not change, and no copy is left.
- **VSC-039:** the messages name the installed version, another major version of the contract runs nothing, and a LUCK without the
  option works as before.
- **VSC-040:** a job that only the developer starts or approves uploads the `.vsix` of the release, the same file, with trusted
  publishing (`vsce publish --oidc`); no secret is stored, and no other job can ask for the permission.
- **VSC-041:** the same query saved with F5 in the window and in the extension gives files with the same content and the same rule for
  the name, on Windows and Linux, and no file is replaced.
- **VSC-042:** each option opens in LUCK the text that is on the screen, or tells why it cannot; it runs no SQL.
- **VSC-043:** the templates are the ones that the person has in LUCK, and the chosen one is written at the cursor.
- **VSC-044:** the assistants are the ones that the person has in LUCK; each one works on the table of the cursor, with the same review
  as any other run.
