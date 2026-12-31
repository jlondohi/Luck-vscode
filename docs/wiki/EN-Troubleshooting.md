# Troubleshooting

[Home](Home.md) · [Español](ES-Solucion-de-problemas.md)

| What happens | What to do |
|---|---|
| **LUCK runs only in a trusted workspace** | Trust the folder: `Ctrl+Shift+P`, **Workspaces: Manage Workspace Trust** |
| **This version of LUCK does not have the options that the extension needs** | Install LUCK 1.3.0 or later and choose it with **LUCK: Select Program** |
| **LUCK ... does not work with this version of the extension** | One of them is much newer. Update the extension, and LUCK if the message asks for both |
| **The LUCK program could not be started** | On Windows, SmartScreen or Smart App Control can block LUCK: start `Luck.exe` once by hand to see the reason. On Linux, check that `Luck` has permission to run |
| **The LUCK program cannot be inside the open workspace** | Move the `Luck` folder out of the project |
| **LUCK could not connect to the data source** | Try it in the LUCK window. If it fails there too, the problem is the driver, the data source or the server, which can be starting. If it works there, see the next row |
| It connects in LUCK, but not here | A driver can need an environment variable that the extension does not pass. Add its name to the setting `luck.environmentVariables` |
| The data source is not in the list | It must be of 64 bits. You can also choose **Enter a name...** and write it |
| `F5`, `F9` or `F10` do something else | The cursor must be in the text of a `.sql` file, in a trusted folder and without debugging. If VS Code offers a debugger for SQL, it is not needed |
| The status bar shows nothing | Another extension can give `.sql` files its own language. Run any command of LUCK and it appears |
| A run seems to do nothing after **Cancel** | The database has not answered yet. Wait, or choose **Force End** |
| Linux, Cloudera driver for Impala: it does not connect, or the error is cut | In `/opt/cloudera/impalaodbc/lib/64/cloudera.impalaodbc.ini`, use `DriverManagerEncoding=UTF-16` and `ODBCInstLib=libodbcinst.so.2` |

## Asking for help

Open an [issue](https://github.com/jlondohi/Luck-vscode/issues) with:

- the versions of VS Code, the extension and LUCK, and your operating system;
- what you did, what you expected and what happened;
- the text of **LUCK: Show Log**. It has no queries, values, names of data sources or paths.

Do not include real data, credentials or the names of your servers. If the problem also happens in the LUCK window, report it to [LUCK](https://github.com/jlondohi/Luck/issues).

---

[← Settings and shortcuts](EN-Settings-and-shortcuts.md) · [Home](Home.md) · [Privacy and security →](EN-Privacy-and-security.md)
