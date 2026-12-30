# First steps

[Home](Home.md) · [Español](ES-Primeros-pasos.md)

After [installing](EN-Installation.md) the extension, VS Code offers a guide with these same steps. To open it later, press `Ctrl+Shift+P`, run **Welcome: Open Walkthrough...** and choose **Get started with Luck - SQL Runner**.

![The guide of the first use, with its five steps](images/en/guide.png)

1. **Trust the folder.** Open a folder with your `.sql` files and, when VS Code asks, trust it. In a folder that is not trusted, the extension starts nothing.
2. **Choose the program.** Press `Ctrl+Shift+P` and run **LUCK: Select Program**. The extension looks for LUCK in the usual folders and offers what it finds. Choose it, or look for the file yourself. You do this once.
3. **Choose the data source.** Open a `.sql` file and click **Select data source** in the status bar, at the bottom. VS Code remembers it for this folder, and the status bar always shows which one is in use.
4. **Write the parameters,** if the file has any. The **LUCK** panel opens by itself with a field for each one. See [Parameters](EN-Parameters.md).
5. **Run.** Press `F10` to run the whole file, or `F9` to run only the statement where the cursor is. The rows appear on the right.

![A SQL file with its parameters below and its rows on the right](images/en/results.png)

## Where everything is

| Place | What it has |
|---|---|
| Top right of the editor | The run button, with its menu: run the file, run a statement, or save a query |
| Right side | **LUCK: Results**, the rows of the last run |
| Bottom panel | **LUCK**, the parameters of the active file |
| Status bar | The data source, and how many parameters need a value |

You can drag both views to another side of the window, and VS Code remembers it.

---

[← Installation](EN-Installation.md) · [Home](Home.md) · [Running SQL →](EN-Running-SQL.md)
