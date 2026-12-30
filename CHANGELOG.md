# Changelog

All notable changes of this extension. The versions follow [Semantic Versioning](https://semver.org).

## 0.1.0

First version, published as a preview. It needs LUCK 1.3.0 or later.

- Run a SQL file (`F10`) or the statement where the cursor is (`F9`) on an ODBC data source, and see the rows in a table on
  the right, without leaving files. The text runs as it is on the screen, also when it is not saved.
- Save every row of a query to a file: CSV in the folder of downloads (`F5`), or CSV, Parquet or NDJSON where you choose
  (`Shift+F5`).
- Write the parameters of a file in a form that follows the text, tells the missing ones and checks their types. Their
  values can be kept in a `.sqlp` file.
- Warnings before a risky statement, such as a `DELETE` without `WHERE`. By default nothing runs.
- Cancel a run and know which statements were executed.
- Mark in the editor the statement that failed.
- Guide of the first use, and search of LUCK in the usual folders.
- English and Spanish.
