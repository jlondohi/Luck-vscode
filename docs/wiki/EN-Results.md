# Results and files

[Home](Home.md) · [Español](ES-Resultados.md)

After a run, the rows appear on the right, in **LUCK: Results**. No file is left on your disk.

![The table of the results, on the right of the editor](images/en/results.png)

- **One link for each statement** that returned rows. Choose it to see them.
- **200 rows at a time.** Use **Next rows** and **Previous rows**.
- **Long values** are cut. Leave the mouse over one to read more of it.
- **Copy the table** copies every row that was read, with the names of the columns, ready to paste in a spreadsheet.

A new run replaces the results of the one before. If you close the view, run **LUCK: Show Results of the Last Run**.

## Partial results

The table reads at most 10,000 rows of each statement, and says **partial result** when there are more. Change it with the [setting](EN-Settings-and-shortcuts.md#settings) `luck.maxRows`. The limit protects your memory: it does not make the query lighter for the database, and without `ORDER BY` it does not say which rows come first.

## Numbers kept as text

When a column has numbers with too many digits, or values that are not numbers, LUCK gives it as text so that nothing is lost. A note below the table names the column and the reason.

## Saving every row

| Key | Command | What it does |
|---|---|---|
| `F5` | **LUCK: Save Query to a File** | Saves the query of the cursor as CSV in your Downloads folder, and opens it |
| `Shift+F5` | **LUCK: Save Query to a File As...** | Asks for the place and the format: CSV, Parquet or NDJSON |

Both run the query, save **all** its rows, whatever the limit of the table, and do not show them. A message tells where the file is, with buttons to open it in VS Code or to show its folder.

- The name is the date and the time, as in LUCK: `20260102-030405.csv`. `Shift+F5` proposes it, and you can change it.
- `F5` never replaces a file: if the name exists, it adds a number, such as `20260102-030405-2.csv`.
- With LUCK 1.4.0 or later, `F5` opens the file with the program of your system for CSV, usually a spreadsheet. A text that it could run as a formula, such as `=1+1`, gets a `'` before. `Shift+F5` writes the values as they are, and opens nothing.
- The CSV is separated by `;` where the system writes decimals with a comma, and by `,` otherwise.
- LUCK reads the whole result in memory before it writes the file, so a very large one needs enough memory.

---

[← Parameters](EN-Parameters.md) · [Home](Home.md) · [Settings and shortcuts →](EN-Settings-and-shortcuts.md)
