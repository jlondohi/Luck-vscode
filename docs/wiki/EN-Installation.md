# Installation

[Home](Home.md) · [Español](ES-Instalacion.md)

The extension has no database driver of its own: it starts LUCK, and LUCK uses the ODBC data sources of your computer. You need the three pieces.

## Requirements

| Piece | Needed |
|---|---|
| Operating system | 64-bit Windows or Linux. There is no version of LUCK for macOS |
| Visual Studio Code | 1.120 or later |
| LUCK | 1.3.0 or later. Version 1.2.0 does not work: it lacks the options that the extension uses |
| ODBC | A driver for your database and a data source (DSN) that uses it. On Linux, also unixODBC |

The extension installs nothing else: it has no other dependencies.

## 1. Install LUCK

1. Download LUCK from its [releases page](https://github.com/jlondohi/Luck/releases).
2. Extract it to a folder of your own. Keep the whole `Luck` folder together, and outside the projects that you open in VS Code: a program inside the open project is refused, because the project could replace it.

The extension uses the command line of LUCK: `Luck-cli.exe` on Windows and `Luck` on Linux.

## 2. Create the data source

Follow [ODBC data sources](https://github.com/jlondohi/Luck/wiki/EN-ODBC-data-sources) in the wiki of LUCK. A data source that works in the LUCK window works here too.

## 3. Install the extension

- **From the Marketplace:** open the **Extensions** view (`Ctrl+Shift+X`), search for **Luck - SQL Runner** and choose **Install**.
- **From a file:** in the same view, open the menu `...`, choose **Install from VSIX...** and select the `.vsix` file.

Continue with the [first steps](EN-First-steps.md).

## On a remote computer

With WSL, SSH or a container, the extension runs there. LUCK, the driver and the data source must be installed there too, and the files saved by `F5` stay there.

## Updating and removing

VS Code updates the extension. LUCK is updated apart, from its own page.

To remove the extension, choose **Uninstall** in the **Extensions** view. It changes nothing in LUCK or in your data sources.

---

[Home](Home.md) · [First steps →](EN-First-steps.md)
