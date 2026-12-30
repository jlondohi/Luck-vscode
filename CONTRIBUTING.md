# Contributing

Thank you for helping.

- **Report a problem or propose a change** in an [issue](https://github.com/jlondohi/Luck-vscode/issues). Never include real
  data, credentials, or the names of your servers or databases.
- **A problem that also happens in the LUCK window** belongs to [LUCK](https://github.com/jlondohi/Luck/issues).
- **A vulnerability** is reported in private: see the [security policy](SECURITY.md).

## Changes of the code

1. Agree on the change in an issue first.
2. Create your branch from the latest `release/` branch, not from `main`, which has only finished versions.
3. Change only what was agreed, with its tests, and its texts in English and Spanish.
4. Run `npm test`. The [development guide](docs/DEVELOPMENT.md) explains how to prepare the computer.
5. Open the pull request to the same `release/` branch. Commits follow [Conventional Commits](https://www.conventionalcommits.org),
   in English.

The extension talks to LUCK only through its command line. A change that adds a database driver, splits the SQL, uses the
network or adds a dependency at run time will not be accepted without a previous agreement.

## The manual

It is in [`docs/wiki`](docs/wiki/Home.md), in English and Spanish, and the wiki of GitHub is a copy: change the files of
the repository, both languages at once.

## License

Contributions are distributed under the license of the extension, the [GPL, version 3 or later](LICENSE). The name and the
logo follow the [trademark policy](https://github.com/jlondohi/Luck/blob/main/TRADEMARK.md) of LUCK.
