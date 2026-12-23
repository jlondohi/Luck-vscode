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

The extension tests download VS Code to `.vscode-test/` and use temporary folders for the user data and the
extensions, never the profile of the developer. `TEST_CODE_VERSION` chooses another version of VS Code.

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

## Versions

TypeScript stays below 6.1 because `typescript-eslint` 8 does not support later versions.
`@types/vscode` matches the lowest version of `engines.vscode`.
