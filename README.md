# LUCK for Visual Studio Code

Runs SQL files from Visual Studio Code through the public command line of
[LUCK](https://github.com/jlondohi/Luck), a database client for ODBC data sources.

**Status:** in development, not published. The `main` branch holds the foundation of the project;
the first features are developed in `release/0.1.0`.

## How it works

The extension starts the command line of LUCK and shows what it reports. It has no database driver,
SQL engine or connection of its own, and it does not depend on the internals of LUCK.

## Use

You need the command line of LUCK (`Luck-cli.exe` on Windows, `Luck` on Linux), in a version that has `--summary` and
`--list-dsn`, and an ODBC data source. The workspace must be trusted.

1. Run **LUCK: Select Program** and choose the command line. It cannot be inside the open workspace.
2. Open a `.sql` file and run **LUCK: Select Data Source**. The choice is kept for the workspace, and the next runs use
   it without asking again. The status bar shows it while a `.sql` file is open.
3. If the file has parameters, run **LUCK: Select Parameter File** and choose its `.sqlp` file.
4. Run **LUCK: Run SQL File**, or use the button of the editor. The whole file runs, and what was executed is not undone.
5. **LUCK: Open Results of the Last Run** opens the rows, saved in CSV.

Each statement saves at most 10,000 rows. Change it with the setting `luck.maxRows`; 0 saves every row. The final message
and the list of results say when a result is partial. This limit is not the one of the LUCK window, does not make the
query lighter for the database, and needs a version of LUCK with the option `--limit`: older ones save every row.

A cancelled run tells which statements were executed. The database can take a while to stop: after ten seconds the end can
be forced, and then the result is unknown. On Windows, versions of LUCK without the option `--stop-on-stdin` end at once,
also with an unknown result: check the database.

## Privacy

No telemetry. The extension sends nothing over the network, stores no credentials and does not write
queries or parameters to its log.

The rows of the last ten runs are saved without encryption in the private storage of the extension, on the computer
where it runs. An older run is deleted when another one starts, so the last ones stay on the disk until then.

## Development

See the [development guide](docs/DEVELOPMENT.md) and the [roadmap](docs/DEVELOPMENT_ROADMAP.md).

## License and name

The license of this repository has not been decided yet: until then, no license is granted.
The name **LUCK** and its logo are claimed as trademarks of their author; see the
[trademark policy](https://github.com/jlondohi/Luck/blob/main/TRADEMARK.md) of LUCK.
