# Development guide

Run every command from the root of the repository.

## Requirements

- Node.js 24.5 or later (tested with 26.15.1) and npm. A portable copy can be kept in `.tools/`, which Git ignores.
- Visual Studio Code 1.120 or later.
- Linux only: the extension tests need a display, or `xvfb-run`.

## New computer

1. Clone the repository, check out the latest `release/` branch and run `npm ci`.
2. Run `npm run setup:code`. It downloads VS Code 1.151.1 from its official site to `.vscode-test/` and checks its hash.
3. On Ubuntu, a display is needed, or `xvfb`, and the libraries of VS Code. The missing ones are listed by
   `ldd <path of code> | grep "not found"`.
4. Run `npm test`.

No environment variable is needed. The command line of LUCK is needed only for `npm run test:real`.
`docs/DEVELOPMENT_LOG.md` is private and is not in a clone: ask the developer for it.

## Commands

| Command | What it does |
|---|---|
| `npm ci` | Installs the exact versions of `package-lock.json`. Installation scripts are disabled in `.npmrc` |
| `npm run setup:code` | Downloads the VS Code of the extension tests, and checks its hash |
| `npm run compile` | Checks the types and writes `out/` |
| `npm run lint` | ESLint, with the naming conventions |
| `npm run test:unit` | Tests that need only Node.js (compile first) |
| `npm run test:extension` | Tests in the Extension Development Host (compile first) |
| `npm test` | All of the above |
| `npm run wiki` | Writes the pages of the wiki in `dist/wiki`, which Git ignores. It publishes nothing |
| `npm run package` | Compiles and writes `luck-vscode.vsix`, which Git ignores. It publishes nothing |
| `npm run test:package` | Installs the package in a temporary profile, checks its files and activates it |
| `npm run test:real` | Optional: tests with the real command line of LUCK (compile first) |

The extension tests use VS Code 1.151.1, already extracted in `.vscode-test/` or named by `LUCK_TEST_CODE`. They never
download it: see [New computer](#new-computer). They run two suites, each with a temporary profile and Workspace Trust enabled, never the profile of the
developer:

- **Trusted:** the tests of `test/extension/`, in an empty window.
- **Restricted:** the tests of `test/extension/restricted/`, in an untrusted folder whose `.vscode/settings.json` tries to
  choose the program.

`npm run test:real` runs a third suite, never part of `npm test`, on a data source for development. Its statements use no
tables, and LUCK gets a temporary user folder. It needs these environment variables, which are never saved:

- `LUCK_TEST_CLI`: absolute path of the command line of LUCK.
- `LUCK_TEST_DSN`: name of the data source. Never use one with real data.
- `LUCK_TEST_SLOW_SQL` (optional): a statement of about ten seconds without tables, such as `select sleep(10000)` in
  Impala. Without it, the test of the cancellation is skipped.

VS Code keeps its own sandbox and receives only the environment variables listed in `scripts/runExtensionTests.mjs`.
Each suite checks the version and the trust of its window, and fails when they are not the expected ones.

npm hooks such as `pretest` do not run, because `ignore-scripts` disables them: chain the steps explicitly.

To check the lowest version of `engines.vscode`, set `LUCK_TEST_CODE_VERSION=1.120.0` for `npm run setup:code` and for the
tests.

GitHub runs lint and the simulated suites on Windows and Linux for each push to `main` or to a `release/` branch, and for each
pull request (`.github/workflows/ci.yml`). It never runs the real command line.

To debug, press `F5` (**Run Extension**).

## Structure

| Folder | Responsibility | Can import `vscode` |
|---|---|---|
| `src/extension.ts` | Activation | Yes |
| `src/commands/` | Commands and their flow | Yes |
| `src/configuration/` | Settings | Yes |
| `src/cli/` | Adapter of the command line: arguments and processes | No |
| `src/summary/` | Parser of the summary of a run | No |
| `src/diagnostics/` | Problems shown in the editor | Yes |
| `src/results/` | Outcome of a run and its files | Yes |
| `l10n/`, `package.nls*.json` | Texts, in English and Spanish. The English ones are in the code; `bundle.l10n.json` repeats them as the base for other languages | |

The code is compiled with `tsc` and not bundled: the extension has no runtime dependencies.

## How a program starts

- Opening a SQL file activates the extension, so that the status bar shows the data source before a run. Only the
  parameters and the review of the statements start LUCK without an action of the user, and they execute nothing. The event depends on the language `sql`: if
  another extension gives `.sql` files its own language, the status bar appears after the first command.
- `GuardedRunner` checks the trust of the workspace before every start, besides the check of each command.
- The path of the program comes only from the settings of the user. Its name must be the one of the command line of LUCK
  and it cannot be inside the workspace; both are checked before it is started for the first time.
- `findPrograms` looks for LUCK in the usual folders when the user has to choose the program. It reads only names of
  folders, starts nothing, and the user always chooses.
- The program receives only the environment variables listed in `src/cli/childEnvironment.ts`, and the ones that the user
  adds in `luck.environmentVariables`. VS Code and Node.js variables are always removed.

## How a file runs

- `FileRunner` runs the `.sql` file of the button, or the active one from the palette or the keyboard, only when the user
  asks and one at a time in each window. It runs the text of the
  editor: when it is not saved, LUCK gets a private copy with the same name, deleted at the end, and the file does not change.
  Only a chosen `.sqlp` file with changes has to be saved.
- Each run has a new folder in the private storage of the extension, deleted when it ends. A window that closed in the
  middle of a run leaves its folder, which a later run deletes after one day.
- A parameter file (`.sqlp`) is used only after the user chooses it for that `.sql` file. A file with the same name is
  offered, never used by itself. Only its path is kept, in the private storage; LUCK reads its content.
- `ParametersView` is a webview, because VS Code has no native form. Its only script, `media/parametersView.js`, draws what
  the extension sends and sends back what is written; the extension accepts only a text for a parameter that it showed.
  LUCK lists the parameters (`--list-params`) when the person stops writing, also of a text that is not saved and while the
  view is closed: it opens the first time that a file has parameters, and the status bar tells how many are missing. The values are kept in memory (`ParameterEdits`) and go to LUCK in a temporary file in JSON, never in the
  arguments, which other programs can see.
- Before each run, LUCK lists the statements (`--list-statements`) with what its window would ask. `statementReview` asks it,
  with "do not run" as the default answer. When LUCK cannot give the list, the user decides. The run receives the hash of
  the file that was reviewed, so that another one is refused, and the number of the statement when only one was asked.
- `StatementReviews` asks for that list in the background when a file opens or is saved, and keeps it for five minutes by the
  hash of the file, so that a run does not wait for it.
- When LUCK refuses a run, which executes nothing, the form gets the focus on the first value that is missing or not valid.
- Cancelling asks LUCK to stop, through its standard input when it has the option `--stop-on-stdin`. Older versions get
  SIGINT: on Windows they end at once and write no summary, so the result is unknown. LUCK stops when the driver answers,
  and after ten seconds the user can force the end. Running the file again while it
  does not stop shows that offer again.
- The files that a summary names are opened only when they are CSV files inside the folder of their run, also after
  following links. The path is checked before the disk is touched.
- `RunResults` keeps the rows of the last run in memory, up to `luck.maxRows` for each statement and 128 MB in total. The
  folder of the run is deleted when they are read, also after a failure. The program tells whether it has `--limit`;
  without it, LUCK reads every row and the user is told once.
- `luck.saveQuery` and `luck.saveQueryAs` run one statement without a limit and move its file to where the user wants it.
  A file of the user is never replaced unless VS Code asked for it.
- LUCK gives some columns of numbers as text to keep their exact values. The final message counts them, and the view of
  the results names each one with its reason.
- `ResultsView` shows the rows in a webview, because VS Code has no native table. The page has no scripts and loads
  nothing: the extension writes the HTML with every text escaped, and its links can only run two commands. LUCK tells the
  separator and the numeric columns; for older versions, the separator is found by reading the first records.
- The statement that failed is marked in the editor until the text changes, the document closes or the file runs again.
- The log has the outcome, the exit code and the number of statements, never names, queries or messages.

## Manual and wiki

The manual is in `docs/wiki`, with a page for each language, and its images in `docs/wiki/images`. A unit test checks that both
languages have the same pages, that no link is broken, and that the commands, keys and settings that it names exist.
The images have invented data: never take them with a real data source.

The wiki of GitHub is a copy. To publish it, only with authorization: run `npm run wiki`, copy `dist/wiki` over a clone of
`https://github.com/jlondohi/Luck-vscode.wiki.git`, review the changes, and push them. GitHub creates that repository when
the first page is written by hand in the **Wiki** tab.

## Publishing a version

Each step needs the authorization of the developer. LUCK is published first, because the manual links to its download.

1. Set the version in `package.json` and `package-lock.json`, and write its changes in `CHANGELOG.md`: a test checks that both
   agree.
2. Run every suite: `npm test`, also with `LUCK_TEST_CODE_VERSION=1.120.0`, `npm run package`, `npm run test:package` and
   `npm run test:real`, on Windows and Linux. Install the `.vsix` in a normal VS Code and use it.
3. Push the `release/` branch and open a pull request from it to `main`, which does not accept direct pushes. When its tests
   pass, merge it with squash: the version is one commit in `main`. Check that `git diff origin/main origin/release/<version>`
   is empty, and that the code analysis of `main` in GitHub finds nothing.
4. Create a draft release in GitHub for the tag `v<version>` on that commit of `main`, with the changes. Attach the `.vsix`
   that was tested, check it, and only then publish the draft: a published release and its tag cannot be changed.
5. Upload the same `.vsix` to the Marketplace: see [Upload to the Marketplace](#upload-to-the-marketplace).
6. Publish the wiki: see [Manual and wiki](#manual-and-wiki).
7. Install the extension from the Marketplace, and check its page, its images and its links.
8. Create the next `release/` branch from `main`, not from the previous one: after the squash their histories differ.

The rule that protects `main` in GitHub requires the tests by name, and the names include the version of VS Code. When those
versions change in `.github/workflows/ci.yml`, change the rule too.

## Upload to the Marketplace

`.github/workflows/publish.yml` uploads the package of a published release. It starts only by hand and from `main`, checks that
the release is immutable and that its package is intact, and then waits. The developer reviews the version and the SHA-256 in
the page of the run, and approves with **Review deployments**. Each upload needs its own approval, given at that moment.

    gh workflow run publish.yml --ref main -f version=<version>

No credential is stored: it uses [trusted publishing](https://code.visualstudio.com/api/working-with-extensions/publishing-extension).
It needs this configuration, once and in this order:

1. In GitHub, the environment `marketplace`, with the developer as required reviewer, only for the branch `main`, and without
   permission for administrators to skip the review. It must exist before `publish.yml` arrives in `main`.
2. In the [page of the publisher](https://marketplace.visualstudio.com/manage), **Trusted Publishing**, **Create**: owner `jlondohi`,
   repository `Luck-vscode`, workflow `publish.yml`, environment `marketplace`.

If it fails, nothing is repeated without a new approval. The developer can always upload the `.vsix` by hand in the same page.

## Common problems

| Message or symptom | Cause |
|---|---|
| `VS Code ... was not found; it is not downloaded` | Step 2 of [New computer](#new-computer) is missing |
| On Linux, the Cloudera driver for Impala gives an error cut after `[H000] [`, or does not find `libiodbcinst.so` | Its `cloudera.impalaodbc.ini` is written for iODBC. With unixODBC, use `DriverManagerEncoding=UTF-16` and `ODBCInstLib=libodbcinst.so.2` |
| Every test of the real suite that runs SQL ends with `not-connected` | The data source is not reachable, or its server is starting. Check it and repeat before looking for a defect |

## Versions

TypeScript stays below 6.1 because `typescript-eslint` 8 does not support later versions.
`@types/vscode` matches the lowest version of `engines.vscode`.
