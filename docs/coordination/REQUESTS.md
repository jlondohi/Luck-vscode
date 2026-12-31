# Requests between luck-vscode and luck-core

Record of this session. The [protocol](COLLABORATION_PROTOCOL.md) explains the states.

## VSCODE-20261225-001: limit the rows saved by each statement

| Field | Value |
|---|---|
| Date | 2026-12-25 |
| From, to | luck-vscode, luck-core |
| State | CLOSED: validated with build `22f4c4d`, and available in `release/1.3.0_c` of LUCK at `81f0b24` |
| Local priority | Medium |
| Blocks | Nothing |
| Pending approvals | None: the developer approved it in the session of LUCK |

- **Description:** an option of the command line for the most rows saved by each statement, and a field of the summary that
  tells when rows were left out.
- **Acceptance criteria:** correct counts with one row less, the same and one more than the limit; no change without the
  option; invalid values refused with code 2; assertions still check every row; a new version of the contract.
- **Agreement, in contract 1.1.0:** `--limit N`, from 1, only with `--silent` and `--output`; `truncated` in
  every statement; `rows` stays the number of rows saved; assertions use the total; `schemaVersion` stays 1.
- **Limits:** the query costs the same on the server, and an assertion still reads every row.
- **Result:** the setting `luck.maxRows` (10,000 by default, 0 for no limit). Real suite passed on Windows and Linux.
- **Next action:** none. Users get the option with version 1.3.0 of LUCK, without a date yet; until then, older versions save every row.

## VSCODE-20261225-002: cancel a run on Windows with a confirmed result

| Field | Value |
|---|---|
| Date | 2026-12-25 |
| From, to | luck-vscode, luck-core |
| State | CLOSED: validated with build `919dbed`, and available in `release/1.3.0_c` of LUCK at `8f867f1` |
| Local priority | Medium |
| Blocks | Nothing: with older versions the extension ends the program and says that the result is unknown |
| Pending approvals | None |

- **Description:** a public way to ask LUCK to stop on Windows, as SIGINT does on Linux.
- **Acceptance criteria:** the cancel reaches the driver, code 130, a summary with the statement `stopped`; defined results
  for early, late and repeated requests; no change without the option.
- **Agreement, in contract 1.2.0:** `--stop-on-stdin`; the line `stop` cancels; the end of the input does nothing.
- **Limit:** with `sleep`, the Impala driver confirms the cancel only when the query ends. The forced end is still needed.
- **Result:** the extension uses the option when `--help` has it, on Windows and Linux, and keeps the forced end. Real suite
  passed on both.
- **Next action:** none. Users get the option with version 1.3.0 of LUCK.

## VSCODE-20261225-003: list the parameters of a SQL file

| Field | Value |
|---|---|
| Date | 2026-12-25 |
| From, to | luck-vscode, luck-core |
| State | CLOSED: validated with build `bac0bcf`, contract 1.3.0, and available in `release/1.3.0_c` of LUCK at `aa3fd10` |
| Local priority | Medium |
| Blocks | Nothing |
| Pending approvals | None |

- **Description:** the parameters of a file with their type, default, value and problem, as JSON, without connecting.
- **Acceptance criteria:** the same parameters and problems as a run; values never logged; an empty list is not an error.
- **Agreement, in contract 1.3.0:** `--list-params FILE.sql`, alone or with `--params-file`. Any text between
  braces in one line counts as a parameter, as in a run, also inside quotes and optimizer hints.
- **Limits:** the output has the values, so it is private. A backslash that the database may refuse is not reported.
- **JSON as a parameter file:** not reliable in versions before `--list-params` for some characters; exact since then.
- **Next action:** none. Users get it with version 1.3.0 of LUCK.

## VSCODE-20261225-004: describe each saved file in the summary

| Field | Value |
|---|---|
| Date | 2026-12-25 |
| From, to | luck-vscode, luck-core |
| State | CLOSED: validated with build `bac0bcf`, contract 1.3.0, and available in `release/1.3.0_c` of LUCK at `aa3fd10` |
| Local priority | Medium |
| Blocks | Nothing: the separator can be guessed from the header |
| Pending approvals | None |

- **Description:** the separator and the columns of each saved file.
- **Acceptance criteria:** correct with both separators, unusual or repeated names, and results without rows.
- **Agreement, in contract 1.3.0:** `separator` and `columns` with `name` and `numeric`. Repeated names are
  numbered; numbers kept as text and columns without values are not numeric.
- **Next action:** none. Users get it with version 1.3.0 of LUCK.

## CORE-20261225-001: name the extension "Luck - SQL Runner"

| Field | Value |
|---|---|
| Date | 2026-12-25 |
| From, to | luck-core, luck-vscode |
| State | CLOSED: applied, and checked by luck-core |
| Local priority | High: before the first publication |
| Blocks | Nothing |
| Pending approvals | None: the developer confirmed the name and the identifier `JulianDLondono.luck-vscode` |

- **Description:** the application is now "Luck - SQL Client", and the extension would be "Luck - SQL Runner".
- **Acceptance criteria:** no "SQL Studio" in what the user sees, and the tests pass.
- **Result:** applied, with `preview` as a field and the need of LUCK in the description.

## VSCODE-20261228-001: list the statements with their review, and run only some

| Field | Value |
|---|---|
| Date | 2026-12-28 |
| From, to | luck-vscode, luck-core |
| State | CLOSED: validated with a local build of LUCK, contract 1.6.0, and integrated in its release branch |
| Local priority | High: before the first release |
| Blocks | Nothing |
| Pending approvals | None |

- **Description:** a list without connecting, with the range of each statement, what the window would warn about and whether
  the data source needs a confirmation; an option to run only some, checked with the hash of the file.
- **Acceptance criteria:** the same statement and the same warnings as the window; the other statements need no
  parameters; a file that changed runs nothing; nothing changes without the options.
- **Agreed:** it is a help for the person and not a control. "No" is the default answer.
- **Result:** `--list-statements`, `--statements` and `--expect-sha256`. The extension reviews every run and runs one statement
  with F9. Real suite passed, 9 of 9, on Windows and Ubuntu 26.04. The confirmation of an organization was simulated here,
  and checked by LUCK with the real program.
- **Next action:** none. Users get it with version 1.3.0 of LUCK.

## VSCODE-20261229-001: start the lists sooner

| Field | Value |
|---|---|
| Date | 2026-12-29 |
| From, to | luck-vscode, luck-core |
| State | CLOSED: validated, and integrated in the release branch of LUCK; the contract does not change |
| Local priority | Medium |
| Blocks | Nothing |
| Pending approvals | None |

- **Description:** load what only a run needs when a run needs it.
- **Result:** measured here on Windows, median: `--list-params` from 637 to 395 ms, `--list-statements` from 724 to 478 ms.
- **Next action:** none. Users get it with version 1.3.0 of LUCK.

## VSCODE-20261229-002: session mode

| Field | Value |
|---|---|
| Date | 2026-12-29 |
| From, to | luck-vscode, luck-core |
| State | ACCEPTED for version 1.5.0 of LUCK: the protocol waits for approval |
| Local priority | Low until then |
| Blocks | Nothing |
| Pending approvals | The developer approves the protocol before any code |

- **Description:** one process that answers messages through its standard input and output, without a network port.
- **Next action:** the developer approves or corrects draft 2 of the protocol.

## VSCODE-20261229-003: the same navigation in both wikis

| Field | Value |
|---|---|
| Date | 2026-12-29 |
| From, to | luck-vscode, luck-core |
| State | CLOSED: both manuals have it |
| Local priority | Low |
| Blocks | Nothing |
| Pending approvals | None |

- **Description:** in every page, links to the index at the top and at the end, with the previous and the next page.
- **Result:** done in the manual of the extension, with a test.
- **Next action:** none. The wiki of LUCK gets it with its version 1.3.0.

## VSCODE-20261229-004: read the version of LUCK and of the contract

| Field | Value |
|---|---|
| Date | 2026-12-29 |
| From, to | luck-vscode, luck-core |
| State | VALIDATED on Windows and Linux with a local build of LUCK, contract 1.7.0 |
| Local priority | Low |
| Blocks | Nothing: the extension looks for the options in `--help` |
| Pending approvals | None |

- **Description:** `--version`, alone, writes the version of LUCK and the one of the contract in a form that a program can read.
- **Acceptance criteria:** no window, connection or files; code 0; a test of LUCK checks both values; `--help` lists the option.
- **Use here:** name the installed version in the messages, and refuse a contract with another major version.
- **Agreed:** one JSON object with `schemaVersion` and both versions, in UTF-8. The contract names the fields before it is built.
- **Result:** `--version`, alone, gives `schemaVersion`, `luck` and `contract`. Older versions end with code 2.
- **Next action:** none. The extension uses it; users get it with version 1.4.0 of LUCK.

## VSCODE-20261231-001: open files in LUCK, in the contract

| Field | Value |
|---|---|
| Date | 2026-12-31 |
| From, to | luck-vscode, luck-core |
| State | VALIDATED on Windows and Linux with a local build of LUCK, contract 1.7.0 |
| Local priority | Medium |
| Blocks | The option "open the file in LUCK" |
| Pending approvals | None |

- **Description:** the names of files without an option, that `--help` already lists: each one opens in its own tab.
- **Acceptance criteria:** described in the contract and tested by LUCK, with the program to start on each system; it runs no SQL.
- **Use here:** a menu with "open the file in LUCK", without a data source, that this option does not take.
- **Result:** the files go to the window that is open; without one, the process is the window. `Luck.exe` on Windows and `Luck` on Linux.
- **Next action:** none. The extension uses it; users get it with version 1.4.0 of LUCK.

## VSCODE-20261231-002: save the CSV with the protection of the window

| Field | Value |
|---|---|
| Date | 2026-12-31 |
| From, to | luck-vscode, luck-core |
| State | VALIDATED on Windows and Linux with a local build of LUCK, contract 1.7.0 |
| Local priority | Medium |
| Blocks | Opening the saved file at once |
| Pending approvals | None |

- **Description:** an option of `--output` that writes a `'` before the texts that a spreadsheet could run as a formula.
- **Acceptance criteria:** the same content as the file of F5 in the window; without the option nothing changes.
- **Use here:** F5. The extension does not change the data that LUCK writes.
- **Result:** `--protect-formulas`, only with `--output` and CSV; in another case, code 2 and nothing runs.
- **Next action:** none. The extension uses it; users get it with version 1.4.0 of LUCK.

## VSCODE-20261231-003: open a query in a new tab, without a file

| Field | Value |
|---|---|
| Date | 2026-12-31 |
| From, to | luck-vscode, luck-core |
| State | VALIDATED on Windows and Linux with a local build of LUCK, contract 1.8.0 |
| Local priority | Low |
| Blocks | The option "open the query in LUCK" |
| Pending approvals | None |

- **Description:** the text through the standard input, in a tab without a name.
- **Acceptance criteria:** no temporary file stays, the text is in no argument or log, and nothing runs.
- **Use here:** the same menu, with the statement of the cursor.
- **Result:** `--new-tab-from-stdin`, up to 1 MiB of UTF-8. Code 1 when the LUCK that is open is an earlier version.
- **Next action:** none. Users get it with version 1.4.0 of LUCK.

## VSCODE-20261231-004: list the templates and the assistants

| Field | Value |
|---|---|
| Date | 2026-12-31 |
| From, to | luck-vscode, luck-core |
| State | VALIDATED on Windows and Linux with a local build of LUCK, contract 1.8.0 |
| Local priority | Low |
| Blocks | The templates and the assistants in the menu |
| Pending approvals | None |

- **Description:** the ones that the person has, as JSON, with a field that tells the assistants with a special behavior.
- **Acceptance criteria:** the same items as the menus of the window, without connecting; an empty list is not an error.
- **Use here:** the same menu. An assistant has the same review as any other run.
- **Result:** `--list-snippets`. The extension runs the assistants of kind `query`; the special ones stay in LUCK.
- **Next action:** none. Users get it with version 1.4.0 of LUCK.

## Notices from luck-core

| Date | Notice | Effect on the extension |
|---|---|---|
| 2026-12-25 | Protocol V1.0 recognized. No requests for this session | None |
| 2026-12-25 | Code 2 with no statements can also come after connecting | None: it is still shown as "executed nothing" |
| 2026-12-25 | Known defect in builds without commit `2e9b9b0`: on Impala, a typed text parameter with a backslash can change when the driver translates queries | Known limitation for `.sqlp` files. The fix is not published by LUCK yet |
| 2026-12-25 | Local Windows and Linux packages are being built, with the fix of the backslash. They are not a release | The Linux one could allow the real suite on Linux |
| 2026-12-25 | With code 2 or 3, no statement of the file was executed. LUCK may send one query of its own before, without tables | None |
| 2026-12-25 | Version 1.3.0 waits until the developer finds the extension usable | New needs should be requested before it |
| 2026-12-25 | LUCK will ask for the missing parameters when a person runs it in a console | None: the extension never gives it a console |

## Contract

LUCK maintains the contract of its command line in its development repository, which is private, together with the
commits and the branches named here. The options, the exit codes and the summary are also described in the page of the
silent mode of its documentation, which users get with version 1.3.0.

- **Accepted version:** 1.8.0. The options that 1.4 and 1.5 add are not used by the extension.

## Builds of LUCK tested with the extension

| Commit | Platform | Result |
|---|---|---|
| `f16b993` | Windows | Real suite passed, 6 of 6 |
| `b3ac08c`, local and not published | Windows | Real suite passed, 6 of 6 |
| `b3ac08c`, local and not published | Ubuntu 26.04 (WSL) | Real suite passed, 6 of 6, with the cancellation confirmed by LUCK |
| `22f4c4d`, local and not published | Windows and Ubuntu 26.04 (WSL) | Real suite passed, 7 of 7, with the limit of rows |
| `919dbed`, local and not published | Windows and Ubuntu 26.04 (WSL) | Real suite passed, 7 of 7, with a confirmed cancellation on both |
| `bac0bcf`, local and not published | Windows and Ubuntu 26.04 (WSL) | Real suite passed, 8 of 8, with the list of parameters and the columns |
| Local build of 2026-12-28, contract 1.5.0, not published | Windows | Real suite passed, 8 of 8 |
| `529382a`, contract 1.7.0, local and not published | Windows and Ubuntu 26.04 (WSL) | Real suite passed, 10 of 10, with the protected CSV; the window tried apart |
| `3367636`, contract 1.8.0, local and not published | Windows and Ubuntu 26.04 (WSL) | Real suite passed, 11 of 11, with the assistants; the new tab tried apart |
