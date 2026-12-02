# Data model: Where a site lives

## Registry entry (sites.json, site-registry.js)

| Field | Kind | Notes |
|---|---|---|
| `name`, `root`, `starter` | as today | `root` is the folder for local and GitHub sites, the Drive folder id for Drive |
| `folder` | path | local and GitHub sites |
| `sources` | `{ owner, repo, private }` | new; GitHub sites only |
| `pages` | `{ owner, repo }` | new; the public repository of published pages (GitHub private sources at creation; Drive and local after first publish) |
| `github`, `folderUrl`, `url` | as today | read for old entries, no longer written for new ones |

`placeOf(entry)` (the one rule) returns `{ storage, sources, pages }`, `storage` in the vocabulary the list already used: `folder` (this computer), `git`, `drive`:

| Entry | place | sources | pages |
|---|---|---|---|
| `folder`, no `github`, no `sources` | local | none | `pages` if published |
| `folder` + `github` (old) | github | `github`, public | `github` |
| `folder` + `sources` | github | `sources` | `pages` |
| no `folder` | drive | none | `pages` or old `github` |

Validation: `sources.repo` and `pages.repo` differ when the owner is the same; a local site
has no `sources`.

## Wizard request (create)

`{ starter, name, palette, language, also, storage: 'local' | 'git' | 'drive', visibility: 'private' | 'public', owner, sourcesRepo, pagesRepo }`

`visibility`, `sourcesRepo`, `pagesRepo` only for `git`; `pagesRepo` ignored for `public`.
Defaults: `visibility: 'private'`; names suggested free in the owner: `<site>` for the pages (it is in the address, `owner.github.io/<site>`) and `<site>-source` for the sources.

## Move request

`{ root, to: 'git' | 'drive', visibility?, owner?, sourcesRepo?, pagesRepo? }`, allowed only
when `placeOf` is `local`.

## A failed attempt's repositories

Not remembered: a retry with the same names finds them taken, and uses them when they are
empty and carry SeedPage's description (`git-site.js nameFor`).

## State transitions

```text
local --Move to GitHub--> github (same root, history pushed)
local --Move to Drive--> drive (new root; old folder to site trash)
local --Put online--> asks to move first
```
