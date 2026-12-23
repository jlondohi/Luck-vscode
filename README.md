# LUCK for Visual Studio Code

Runs SQL files from Visual Studio Code through the public command line of
[LUCK](https://github.com/jlondohi/Luck), a database client for ODBC data sources.

**Status:** in development, not published. The `main` branch holds the foundation of the project;
the first features are developed in `release/0.1.0`.

## How it works

The extension starts the command line of LUCK and shows what it reports. It has no database driver,
SQL engine or connection of its own, and it does not depend on the internals of LUCK.

## Privacy

No telemetry. The extension sends nothing over the network, stores no credentials and does not write
queries or parameters to its log.

## Development

See the [development guide](docs/DEVELOPMENT.md) and the [roadmap](docs/DEVELOPMENT_ROADMAP.md).

## License and name

The license of this repository has not been decided yet: until then, no license is granted.
The name **LUCK** and its logo are claimed as trademarks of their author; see the
[trademark policy](https://github.com/jlondohi/Luck/blob/main/TRADEMARK.md) of LUCK.
