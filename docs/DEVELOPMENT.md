# Development guide

Run every command from the root of the repository.

## Requirements

- Node.js 24.5 or later (tested with 26.15.1) and npm. A portable copy can be kept in `.tools/`, which Git ignores.
- Visual Studio Code 1.120 or later.
- Linux only: the extension tests need a display, or `xvfb-run`.

## Commands

| Command | What it does |
|---|---|
| `npm ci` | Installs the exact versions of `package-lock.json`. Installation scripts are disabled in `.npmrc` |
| `npm run compile` | Checks the types and writes `out/` |
| `npm run lint` | ESLint, with the naming conventions |
| `npm run test:unit` | Tests that need only Node.js (compile first) |
| `npm run test:extension` | Tests in the Extension Development Host (compile first) |
| `npm test` | All of the above |
| `npm run package` | Compiles and writes `luck-vscode.vsix`, which Git ignores. It publishes nothing |
| `npm run test:package` | Installs the package in a temporary profile, checks its files and activates it |
| `npm run test:real` | Optional: tests with the real command line of LUCK (compile first) |

The extension tests use VS Code 1.151.1, already extracted in `.vscode-test/` or named by `LUCK_TEST_CODE`. They never
download it. They run two suites, each with a temporary profile and Workspace Trust enabled, never the profile of the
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
| `l10n/`, `package.nls*.json` | Texts, in English and Spanish | |

The code is compiled with `tsc` and not bundled: the extension has no runtime dependencies.

## How a program starts

- `GuardedRunner` checks the trust of the workspace before every start, besides the check of each command.
- The path of the program comes only from the settings of the user. Its name must be the one of the command line of LUCK
  and it cannot be inside the workspace; both are checked before it is started for the first time.
- The program receives only the environment variables listed in `src/cli/childEnvironment.ts`, and the ones that the user
  adds in `luck.environmentVariables`. VS Code and Node.js variables are always removed.

## How a file runs

- `FileRunner` runs the active `.sql` file, only when the user asks and one at a time in each window. LUCK reads the file
  on the disk, so changes must be saved first.
- Each run has a new folder in the private storage of the extension, with its summary and its rows in CSV. The last ten
  runs are kept, and older ones are deleted when another run starts.
- A parameter file (`.sqlp`) is used only after the user chooses it for that `.sql` file. A file with the same name is
  offered, never used by itself. Only its path is kept, in the private storage; the extension never reads its content.
- Cancelling interrupts the program. On Windows it ends at once and writes no summary, so the result is unknown. On Linux
  LUCK stops when the driver answers, and after ten seconds the user can force the end.
- The files that a summary names are opened only when they are CSV files inside the folder of their run, also after
  following links. The path is checked before the disk is touched.
- LUCK saves some columns of numbers as text to keep their exact values. The final message counts them, and the list of
  results names each one with its reason.
- The statement that failed is marked in the editor until the text changes, the document closes or the file runs again.
- The log has the outcome, the exit code and the number of statements, never names, queries or messages.

## Versions

TypeScript stays below 6.1 because `typescript-eslint` 8 does not support later versions.
`@types/vscode` matches the lowest version of `engines.vscode`.
