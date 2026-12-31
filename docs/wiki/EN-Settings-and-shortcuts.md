# Settings and shortcuts

[Home](Home.md) · [Español](ES-Configuracion-y-atajos.md)

## Commands

Press `Ctrl+Shift+P` and type **LUCK**.

| Command | Key |
|---|---|
| **LUCK: Run SQL File** | `F10` |
| **LUCK: Run Statement at Cursor** | `F9` |
| **LUCK: Save Query to a File** | `F5` |
| **LUCK: Save Query to a File As...** | `Shift+F5` |
| **LUCK: Open File in LUCK** | |
| **LUCK: Open Query in LUCK** | |
| **LUCK: Insert Template...** | |
| **LUCK: Run Assistant...** | |
| **LUCK: Show Results of the Last Run** | |
| **LUCK: Select Data Source** | |
| **LUCK: Select Parameter File** | |
| **LUCK: Save Parameters As...** | |
| **LUCK: Discard Written Values** | |
| **LUCK: Select Program** | |
| **LUCK: Show Log** | |

The keys are the ones of the LUCK window. They work only with the cursor in a `.sql` file of a trusted folder, and not while you debug: elsewhere they keep their usual use in VS Code. To change them, press `Ctrl+K Ctrl+S` and search for **LUCK**.

## Settings

Press `Ctrl+,` and search for `luck`.

| Setting | By default | What it is |
|---|---|---|
| `luck.executablePath` | empty | The command line of LUCK. **LUCK: Select Program** writes it |
| `luck.maxRows` | 10,000 | The most rows that the table shows for each statement, from 1 to 100,000. It does not change the limit of the LUCK window |
| `luck.environmentVariables` | empty | Names of more environment variables that LUCK can receive, for drivers that need them. Write only the names, never the values |

They are settings of your computer: a project cannot change them, so that opening one never chooses which program runs.

The rules of the warnings and the other options of LUCK are changed in LUCK.

---

[← Results and files](EN-Results.md) · [Home](Home.md) · [Troubleshooting →](EN-Troubleshooting.md)
