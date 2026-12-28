# Luck - SQL Runner

Runs SQL files from Visual Studio Code through the public command line of
[LUCK](https://github.com/jlondohi/Luck), a database client for ODBC data sources.

**Status:** in development, not published. The `main` branch holds the foundation of the project;
the first features are developed in `release/0.1.0`.

![A SQL file with its parameters and the table of its results in the LUCK panel](images/results.png)

The parameters of the file appear before it runs, with the ones that have no value:

![The value of a parameter being written, with the missing ones marked in the LUCK panel](images/parameters.png)

The data of both images is invented.

## How it works

The extension starts the command line of LUCK and shows what it reports. It has no database driver,
SQL engine or connection of its own, and it does not depend on the internals of LUCK.

## Use

You need the command line of LUCK (`Luck-cli.exe` on Windows, `Luck` on Linux), in a version that has `--summary` and
`--list-dsn`, and an ODBC data source. The workspace must be trusted.

1. Run **LUCK: Select Program**. It offers the ones that it finds in the usual folders, and you can choose another file. The
   program cannot be inside the open workspace.
2. Open a `.sql` file and run **LUCK: Select Data Source**. The choice is kept for the workspace, and the next runs use
   it without asking again. The status bar shows it while a `.sql` file is open.
3. If the file has parameters, write their values in the **LUCK** panel, which tells the missing ones, or run the file:
   it asks for the values that it needs. You can also choose a `.sqlp` file with **LUCK: Select Parameter File**. The
   written values are used in the runs of this window, and are saved in a file only with **LUCK: Save Parameters As**.
   Older versions of LUCK cannot list the parameters.
4. Press `F10` in the editor, use its run button, or run **LUCK: Run SQL File**. The whole file runs, and what was
   executed is not undone. `F9` runs only the statement where the cursor is. The keys are the ones of LUCK, and they can be
   changed in the keyboard shortcuts of VS Code.
5. The rows appear in the **LUCK** panel, in a table for each statement, with up to 10,000 rows. **LUCK: Open Results of
   the Last Run** opens the whole files, saved in CSV.

Each statement saves at most 10,000 rows. Change it with the setting `luck.maxRows`; 0 saves every row. The final message
and the list of results say when a result is partial. This limit is not the one of the LUCK window, does not make the
query lighter for the database, and needs a version of LUCK with the option `--limit`: older ones save every row.

A cancelled run tells which statements were executed. The database can take a while to stop: after ten seconds the end can
be forced, and then the result is unknown.

Before a run, the extension asks what the window of LUCK would ask: about possible mistakes, such as a `DELETE` without
`WHERE`, and about changes in a data source where your organization wants a confirmation. By default nothing runs. It is a
help and not a control: it does not replace the permissions of the database. Older versions of LUCK cannot review a file
or run one statement.

On Windows, versions of LUCK without the option `--stop-on-stdin` end at once,
also with an unknown result: check the database.

## Privacy

No telemetry. The extension sends nothing over the network, stores no credentials and does not write
queries or parameters to its log. The values of the parameters that you write are kept in memory. Each run, and each
check of LUCK, gets them in a temporary file, deleted when it ends.

The rows of the last ten runs are saved without encryption in the private storage of the extension, on the computer
where it runs. An older run is deleted when another one starts, so the last ones stay on the disk until then.

## Development

See the [development guide](docs/DEVELOPMENT.md) and the [roadmap](docs/DEVELOPMENT_ROADMAP.md).

## License and name

Copyright © 2026 Julian D. Londoño H.

The code is free software under the [GNU General Public License](LICENSE), version 3 or (at your option) any later version
(`GPL-3.0-or-later`), as LUCK itself. It comes without any warranty.

The name **LUCK** and its logo, [`images/icon.png`](images/icon.png), are not covered by that license. They are claimed as
trademarks of their author; see the [trademark policy](https://github.com/jlondohi/Luck/blob/main/TRADEMARK.md) of LUCK.
