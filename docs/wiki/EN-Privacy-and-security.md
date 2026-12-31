# Privacy and security

[Home](Home.md) · [Español](ES-Privacidad-y-seguridad.md)

## What the extension does not do

- It has no telemetry and sends nothing over the network. Only LUCK connects, to the data source that you choose.
- It does not ask for or store passwords. They belong in the data source or in its driver.
- It does not run SQL when a file or a folder opens: only when you ask.
- Its log has no queries, values, names of data sources or paths.

## What it keeps

| What | Where | Until when |
|---|---|---|
| The rows of the last run | Memory | The next run, or the window closes |
| The values of the parameters that you write | Memory | The window closes, or you save or discard them |
| The name of the data source of each folder, and the path of the parameter file of each `.sql` file | The private storage of VS Code | You choose others |
| The path of LUCK and the other settings | Your VS Code settings | You change them |

LUCK gives the rows in a file. The extension uses a private temporary folder for each run, without encryption, and deletes it when the run ends, also if it fails. In the same way, LUCK receives there the values of the parameters, and the text that you have not saved, to find its parameters or to run it. If VS Code closes in the middle of a run, the folder stays until a later run deletes it, after one day.

What you save with `F5` or `Shift+F5` is a normal file of yours.

## When LUCK starts

- When you run, save, list the data sources, or use the **LUCK** menu.
- By itself, only while a `.sql` file is open: to find its parameters and to review its statements. It does not connect and executes nothing.

## Protections

- Nothing starts in a folder that you do not trust.
- A project cannot choose the program, and a program inside the project is refused.
- LUCK receives only the environment variables that it needs, also when its window opens, not the ones that can hold tokens or keys.
- If a file changes after the warnings were shown, LUCK refuses to run it.

To report a vulnerability, follow the [security policy](https://github.com/jlondohi/Luck-vscode/blob/main/SECURITY.md). Do not open a public issue.

---

[← Troubleshooting](EN-Troubleshooting.md) · [Home](Home.md)
