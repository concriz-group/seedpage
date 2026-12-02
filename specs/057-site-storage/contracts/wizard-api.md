# Contract: wizard and site list calls

All calls are the wizard's existing jobs (`POST /api/jobs`, `{ type, ... }`, progress through
`GET /api/jobs/<id>`), behind the wizard key as today.

## `GET /api/state`

`storages: ['folder', 'git', 'drive']` (git only with a GitHub client), and per site its
registry entry with `storage` (`placeOf`). The list of sites (`/seedpage/api/sites`) adds, for
private sources, `private: true` and `pagesUrl`.

Names are not suggested by a job (that would ask GitHub's code just to suggest): empty fields
get free names when the site is made.

## Job `create`

Request as in data-model.md. Progress codes (each with an `wizard.progress.<code>` text):
`creatingFolder` (local), `creatingRepo { repo, private }`, `sendingSite`, `building`.
Errors: `github_owner` (as today), `repo_taken { repo }`, `same_repo`,
`partial { repos: [owner/repo] }` (R3: kept for a retry).

## Job `move` (new)

`{ type: 'move', root, to: 'git' | 'drive', visibility?, owner?, sourcesRepo?, pagesRepo? }`
-> `{ name, root, storage }`, also through the list's `/seedpage/api/site-jobs`.
Errors: `not_local`, `convert_blocked { what }`, the GitHub errors above, and Google's as in
`create`.

## Job `publish`

Unchanged request. For a local site answers `move_first` and does nothing.
