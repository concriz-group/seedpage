# Contributing to SeedPage

Thank you for helping. Questions, ideas and sites you made go to
[Discussions](https://github.com/concriz-group/seedpage/discussions); bugs go to
[Issues](https://github.com/concriz-group/seedpage/issues).

## Ways to help

- **Try a starter** and tell us what got in your way.
- **Translate SeedPage**: every text is in `locales/<language>.json`, English first. A new
  language is a new file with the same keys.
- **Build a component**: a module in `src/components/<name>.js` and its markup in
  `src/components/<name>/*.liquid`, as described in
  [`docs/design/components.md`](docs/design/components.md).
- **Fix a bug or build a feature** from an issue; for anything larger than a fix, open a
  discussion first so we agree on the design.

## Before a pull request

The rules are in [`.specify/memory/constitution.md`](.specify/memory/constitution.md). In
short:

- Tests first: `npm test` runs offline; `npm run test:coverage` must pass (90% lines,
  branches and functions at least).
- Pages a change touches keep 100 on Lighthouse (`npm run lighthouse` for the starters).
- Code, comments and commit messages in English; every text a person reads in every file
  of `locales/`.
- One change per commit, with a one-line message that says what it does
  (`Add pagination to the list-pages component`).
- No keys, tokens or passwords in the repository; CI scans every commit with gitleaks.

By contributing you agree that your work is published under the [MIT License](LICENSE).
