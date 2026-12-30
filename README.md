# Luck - SQL Runner

Runs SQL files on ODBC data sources from Visual Studio Code, with the [LUCK](https://github.com/jlondohi/Luck) desktop
application. [Manual en español](docs/wiki/ES-Primeros-pasos.md).

This is its first version, published as a preview. Tell what you miss in the
[issues](https://github.com/jlondohi/Luck-vscode/issues).

![A SQL file with the form of its parameters below and the table of its results on the right](images/results.png)

- **Run** the whole file (`F10`) or the statement where the cursor is (`F9`), and see the rows in a table, without files.
- **Save** every row of a query (`F5`) as CSV, Parquet or NDJSON.
- **Write the parameters** of the file in a form that tells the missing ones while you write.
- **Warnings** before a risky statement, such as a `DELETE` without `WHERE`. By default nothing runs.
- **Cancel** and know what was executed. The statement that fails is marked in the editor.
- In English and Spanish.

![The form of the parameters, with the missing ones marked](images/parameters.png)

The data of both images is invented.

## Requirements

- 64-bit Windows or Linux, and Visual Studio Code 1.120 or later.
- LUCK 1.3.0 or later.
- An ODBC data source with its driver. On Linux, also unixODBC.

## Start

1. Install the three pieces: see [Installation](docs/wiki/EN-Installation.md).
2. Run **LUCK: Select Program** and choose LUCK.
3. Open a `.sql` file of a trusted folder and choose the data source in the status bar.
4. Press `F10`.

What a statement changes in the database is not undone.

## Manual

| English | Español |
|---|---|
| [Installation](docs/wiki/EN-Installation.md) | [Instalación](docs/wiki/ES-Instalacion.md) |
| [First steps](docs/wiki/EN-First-steps.md) | [Primeros pasos](docs/wiki/ES-Primeros-pasos.md) |
| [Running SQL](docs/wiki/EN-Running-SQL.md) | [Ejecutar SQL](docs/wiki/ES-Ejecutar-SQL.md) |
| [Parameters](docs/wiki/EN-Parameters.md) | [Parámetros](docs/wiki/ES-Parametros.md) |
| [Results and files](docs/wiki/EN-Results.md) | [Resultados y archivos](docs/wiki/ES-Resultados.md) |
| [Settings and shortcuts](docs/wiki/EN-Settings-and-shortcuts.md) | [Configuración y atajos](docs/wiki/ES-Configuracion-y-atajos.md) |
| [Troubleshooting](docs/wiki/EN-Troubleshooting.md) | [Solución de problemas](docs/wiki/ES-Solucion-de-problemas.md) |
| [Privacy and security](docs/wiki/EN-Privacy-and-security.md) | [Privacidad y seguridad](docs/wiki/ES-Privacidad-y-seguridad.md) |

## Privacy

No telemetry and no network access: only LUCK connects, to the data source that you choose. The extension does not ask for
passwords, and its log has no queries, values or names. The rows stay in memory. See
[Privacy and security](docs/wiki/EN-Privacy-and-security.md).

## Help and development

[Support](SUPPORT.md), [changes](CHANGELOG.md), [contributing](CONTRIBUTING.md), [security policy](SECURITY.md),
[development guide](docs/DEVELOPMENT.md) and [roadmap](docs/DEVELOPMENT_ROADMAP.md).

## License and name

Copyright © 2026 Julian D. Londoño H.

The code is free software under the [GNU General Public License](LICENSE), version 3 or (at your option) any later version
(`GPL-3.0-or-later`), as LUCK itself. It comes without any warranty.

The name **LUCK** and its logo, [`images/icon.png`](images/icon.png), are not covered by that license. They are claimed as
trademarks of their author; see the [trademark policy](https://github.com/jlondohi/Luck/blob/main/TRADEMARK.md) of LUCK.
