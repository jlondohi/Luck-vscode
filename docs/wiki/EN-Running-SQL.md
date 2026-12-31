# Running SQL

[Home](Home.md) · [Español](ES-Ejecutar-SQL.md)

| Key | Command | What it does |
|---|---|---|
| `F10` | **LUCK: Run SQL File** | Runs every statement of the file, in order |
| `F9` | **LUCK: Run Statement at Cursor** | Runs only the statement where the cursor is |
| `F5` | **LUCK: Save Query to a File** | Runs that statement and saves all its rows. See [Results and files](EN-Results.md#saving-every-row) |

The statements of a file are separated by `;`. What runs is the text on the screen, also when it is not saved, and your file does not change. One file runs at a time in each window.

> **What a statement changes in the database is not undone.** There is no automatic rollback, not even if a later statement fails or you cancel.

## Warnings before a run

The extension asks before running a statement that looks like a mistake:

- `UPDATE` or `DELETE` without `WHERE`;
- `DROP` or `TRUNCATE`;
- `JOIN` without `ON` or `USING`.

![A question before a DELETE without WHERE](images/en/review.png)

The answer by default is **Do Not Run**: `Enter` and `Esc` run nothing. The rules are the ones of your LUCK settings, and an organization can also ask for a confirmation before changing data in some data sources.

It is a help, not a barrier. The rules read the text of the statement, and they do not replace the permissions of the database.

## When a statement fails

The run stops there: the statements before it were executed, and the ones after it were not. The editor underlines the statement that failed, and the message of the database is in the notification and in the **Problems** view (`Ctrl+Shift+M`).

![A statement that failed, underlined in the editor](images/en/error.png)

The mark disappears when you edit the file or run it again.

## Opening the file in LUCK

Press the right button of the mouse in the editor and choose **LUCK**, **Open File in LUCK**. The file opens in a new tab of the LUCK window, which starts if it was closed. It needs LUCK 1.4.0 or later.

- Nothing runs. The window uses its own data source, not the one of this folder.
- LUCK reads the file on the disk. If it has changes that are not saved, the extension asks you before saving it.
- The values that you wrote in the parameters form are not passed. LUCK loads the `.sqlp` file with the same name as the `.sql` file, if there is one.
- The window is yours: it stays open when you close VS Code.

## Cancelling

Choose **Cancel** in the notification of the run. LUCK asks the database to stop, and then the extension tells which statements were executed.

Some databases answer only when the statement ends, so it can take a while. After ten seconds you can choose **Force End**: it ends at once, but the result is unknown and the query may go on in the server. Check the database.

---

[← First steps](EN-First-steps.md) · [Home](Home.md) · [Parameters →](EN-Parameters.md)
