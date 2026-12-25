# Consolidated audit, 2026-12-25

Joins the [independent audit](2026-12-25_independent_audit.md) of commit `b15dae5` with the earlier reviews.
"Fixed" means changed after that commit, with the tests of the last section passed.

Effort: S (under an hour), M (up to a day), L (more). Priority: P1 high, P2 medium, P3 improvement. There is no P0.

## Findings

| ID | Category | Severity | Priority | Effort | Status |
|---|---|---|---|---|---|
| AUD-01 | User experience, safety | Medium | P1 | S | FIXED, decided by the developer |
| AUD-02 | Security | Low | P2 | S | FIXED |
| AUD-03 | Privacy, data | Medium | P1 | S | FIXED |
| AUD-04 | Business logic | Medium | P1 | S | FIXED |
| AUD-05 | Error handling | Medium | P1 | S | FIXED |
| AUD-06 | Diagnostics | Low | P2 | S | FIXED, without its own test |
| AUD-07 | Compatibility | Low | P3 | S | FIXED |
| AUD-08 | Documentation, privacy | Medium | P1 | S | FIXED |
| AUD-09 | Documentation | Medium | P1 | S | FIXED |
| AUD-10 | Compatibility | Low | P2 | S | FIXED |
| AUD-11 | Dependencies | Low | P3 | S | FIXED |
| AUD-12 | Performance | Medium | P2 | M | FIXED, with builds of LUCK that have `--limit` |
| AUD-13 | Tests | Low | P2 | M | FIXED |
| AUD-14 | Tests, real command line | Low | P2 | M | FIXED |
| AUD-15 | Dependencies | Low | P3 | S | OPEN, waits for new versions |
| AUD-16 | Production | Medium | P2 | M | OPEN, needs a decision |
| AUD-17 | Code quality | Low | P3 | S | FIXED |

### AUD-01: the first run after a restart did not show its data source before it started

- **Evidence:** `activationEvents` was empty in `package.json`, so the status bar item of
  `src/commands/dataSourceCommands.ts` (`createDataSourceStatus`) appeared only after the first command.
  `FileRunner.run` in `src/commands/runCommands.ts` then used the remembered data source.
- **Impact:** a file could run on a data source that the user forgot. The progress message named it when it already ran.
- **Solution:** activate with `onLanguage:sql`, only to show the status bar. No program starts. It replaces the earlier rule
  "never activates by itself". If another extension gives `.sql` files its own language, the status bar still appears late.
- **Accepted when:** opening a `.sql` file shows the data source, and a test proves that no process starts.

### AUD-02: file names could add links to notifications

- **Evidence:** VS Code turns `[a](command:x)` into a link. The names of the SQL and parameter files were not escaped
  in `src/commands/runCommands.ts`. Such a name is possible on Linux. In lists, `$(` was drawn as an icon.
- **Impact:** a project could show a link that runs a VS Code command, if the user clicks it.
- **Solution:** escape every name, as was already done with the texts of the drivers.
- **Accepted when:** a test with such a name shows it without a link.

### AUD-03: one folder in use stopped the deletion of every older run

- **Evidence:** `pruneRunFolders` in `src/cli/runFolder.ts` ended at the first error. Reproduced on Windows with a
  folder in use: four of four folders stayed.
- **Impact:** rows of the user stay on the disk longer than documented.
- **Solution:** go on with the other folders and report the error at the end.
- **Accepted when:** a test keeps only the folder in use.

### AUD-04: "executed nothing" was shown even if the summary listed executed statements

- **Evidence:** `interpretRun` in `src/summary/runOutcome.ts` accepted codes 2 and 3 with any statement. Reproduced with
  a synthetic summary; never seen with the real program.
- **Impact:** a false statement about what happened in the database.
- **Solution:** such a run is "unknown".
- **Accepted when:** the unit test of contradictory summaries covers both codes.

### AUD-05: the forced end could be lost

- **Evidence:** `FileRunner.cancel` in `src/commands/runCommands.ts` offered it once. Closing that message left no other way.
- **Impact:** on Linux, no other file could run until the driver answered or the window closed.
- **Solution:** running a file again while the cancelled one does not stop shows the offer again.
- **Accepted when:** a test ends such a run.

### AUD-06: a mark could be placed with other text in the editor

- **Evidence:** `FileRunner.execute` took the version of the document at the start, not when it was saved.
- **Impact:** an edit in that short time could put the mark on the wrong line.
- **Solution:** no mark when the document has changes at the start.
- **Accepted when:** the diagnostics tests pass. The short interval itself has no test.

### AUD-07: the check of the program did not look for every option

- **Evidence:** `requiredOptions` in `src/cli/cliOutput.ts` lacked `--path`, `--dsn` and `--output`, against its comment.
- **Impact:** small: every known version with the other options has these too.
- **Solution:** look for all of them.
- **Accepted when:** the unit test refuses a help without one, and the real program is accepted.

### AUD-08: the README did not say that rows are kept on the disk

- **Evidence:** its privacy section named only credentials, queries and parameters.
- **Impact:** a user could not know that data stays without encryption in the storage of the extension.
- **Solution:** say it, with the number of runs and when they are deleted.
- **Accepted when:** the README agrees with `keptRuns` and `pruneRunFolders`.

### AUD-09: no guide for users or for a new computer

- **Evidence:** the README had no steps of use. The development guide did not say how to get the VS Code that the tests
  need and never download.
- **Impact:** `npm test` fails on a new clone without an explanation.
- **Solution:** both guides, with the check of the hash.
- **Accepted when:** the steps are written. They have not been followed on an empty computer.

### AUD-10: the lowest version of VS Code was never tested

- **Evidence:** `engines.vscode` is `^1.120.0`, but the launcher accepted only 1.151.1.
- **Impact:** the declared compatibility was an assumption.
- **Solution:** `LUCK_TEST_CODE_VERSION` in `scripts/runExtensionTests.mjs`.
- **Accepted when:** the trusted and restricted suites pass on 1.120.0.

### AUD-11: unused development dependency

- **Evidence:** nothing imported `@vscode/test-electron`: the launcher starts VS Code by itself.
- **Impact:** more packages to review.
- **Solution:** remove it, without changing the version of any other package.
- **Accepted when:** `npm ci` and every suite pass.

### AUD-12: there is no limit of saved rows

- **Evidence:** every run uses `--output`, and contract 1.0.1 has no option to limit the rows.
- **Impact:** a query on a large table can fill the disk.
- **Solution:** agree on an option with LUCK. The extension must not change the SQL.
- **Accepted when:** the contract has the option and a run over the limit says so. Contract 1.1.0 has it, and `luck.maxRows` uses it.

### AUD-13: dialogs without automatic tests

- **Evidence:** no test covers the question to save, the cancel button, the file dialogs or the choice among results.
- **Impact:** a regression there would be found only by hand.
- **Solution:** `test/extension/dialogs.test.ts` answers the dialogs in place of the user. How VS Code draws them stays for a
  manual check.
- **Accepted when:** each dialog has a test of acceptance and one of rejection.

### AUD-14: real command line not run on Linux

- **Evidence:** there is no driver, driver manager or Linux build of LUCK.
- **Impact:** a confirmed cancellation (code 130) has only been simulated.
- **Solution:** install them, which needs elevated privileges, and run `npm run test:real`.
- **Accepted when:** the real suite passes on Linux. It passed with build `b3ac08c` and the driver in a temporary folder.

### AUD-15: moderate advisories in development tools

- **Evidence:** `npm audit` gives four, all from `minimatch` 10. The latest `mocha` (12.0.3) and `@vscode/vsce` (4.1.1) ask for `^10`.
- **Impact:** none in the package, which has no runtime dependencies.
- **Solution:** wait. The proposal of `npm audit fix --force` is an older `mocha`.
- **Accepted when:** `npm audit` is clean with compatible versions.

### AUD-16: not ready to publish

- **Evidence:** version 0.0.1, publisher `local-development`, `UNLICENSED`, no icon and no continuous integration.
- **Impact:** it can only be installed from a local file.
- **Solution:** the license (GPL v3), the publisher (`JulianDLondono`) and the icon are decided. Register the publisher, choose
  the version and consider running the simulated suites on each push.
- **Accepted when:** the decisions are recorded in the roadmap.

### AUD-17: scripts are not checked by ESLint

- **Evidence:** `eslint.config.mjs` has rules only for `src/**/*.ts` and `test/**/*.ts`.
- **Impact:** small: there are two scripts.
- **Solution:** a block for `scripts/*.mjs` with the rules that need no types.
- **Accepted when:** `npm run lint` checks them.

## Earlier reviews

This repository and its Git history have no earlier audit. These sources, all outside it, mention the extension:

| Source | Problem | Classification |
|---|---|---|
| Review of the test launcher, 2026-12-23 | The sandbox of Chromium was disabled | RESOLVED |
| Same | The trust was not asserted in a positive way | RESOLVED |
| Same | The version was not fixed, and could be downloaded | RESOLVED: 1.151.1 by default, never downloaded |
| Same | The launcher passed its whole environment | RESOLVED |
| Audit of LUCK, part 1, 2026-12-02 | The silent mode did nothing | RESOLVED: the real suite passes |
| Audit of LUCK, part 3, 2026-12-13 | No console output on Windows, summary, parameter file or list of data sources | RESOLVED: used by the real suite |
| Same | The silent mode fails on Linux without the graphic libraries | NOT VERIFIABLE here: no Linux build |
| Contract 1.0.1, known defect | On Windows, a character outside the code page ends the run | PARTIALLY RESOLVED: a fix exists in LUCK, but not in build `f16b993` |

The rest of the audits of LUCK is about that program and was not evaluated.

- **Regressions and contradictions:** none found. Part 1 of the audits of LUCK describes an older state than part 3.
- **Found only here:** AUD-01 to AUD-12 and AUD-17. AUD-13 to AUD-16 were already known to the project.
- **Not detected at first:** the defect of the code page, known through the contract.
- **Recurring cause:** protections written for one text or path and not applied to the similar ones (AUD-02, AUD-04, AUD-07).

## Tests after the changes

| Check | Windows | Ubuntu 26.04 (WSL) |
|---|---|---|
| Lint, compile, 68 unit tests | Passed | Passed |
| Trusted (30) and restricted (3) suites, VS Code 1.151.1 | Passed | Passed |
| The same suites, VS Code 1.120.0 | Passed | Passed before the limit of rows (28 and 3) |
| Package suite (4) | Passed | Passed |
| Real command line (7), no tables, build `22f4c4d` | Passed | Passed |

Some runs of the real suite ended with `not-connected` while the development server did not answer. The command line of
LUCK alone got the same error. With the server active, every test passed with the final code.

The new tests of AUD-02 (messages), AUD-03, AUD-04, AUD-05 and AUD-07 were also run on the code before the changes, and failed there.
