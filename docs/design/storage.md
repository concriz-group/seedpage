# Storage layer ("DAO"): Drive or Git behind one interface

Status: draft for review, 2026-11-21. Decided by the owner: this layer exists before the
public launch.

## 1. Why

Today SeedPage speaks Google Drive below the content level: the build reads Docs API JSON
and Sheets, the author interface writes Docs batchUpdate requests. A second place to keep a
site (a Git repository of readable files) needs a layer that speaks *site, page,
component, settings*, with one adapter per backend. Everything above it stays: console,
editors, AI chat, MCP, components, themes, build, publish.

## 2. Where the seam is (code as of `main` ea6e8b6)

The build already consumes normalized shapes:

- the site map from `discover-site.js` (entries by id: kind, name, path, stamp);
- a page as `parseDocBlocks` output: `{ title, blocks, images, links }`, each block
  `{ type, variants, id, rows: Cell[][] }` (Cell: empty, image, link, richtext);
- configuration as Sheet tabs `{ tab: string[][] }`, read by pure parsers
  (`site-settings`, `template-sheet`, `page-settings`, `policies`, `tags`, `data-sources`).

The author interface writes through one object, `createAuthorWrites` (`author-write.js`),
with about 25 content-level operations (insert, update, move, remove a component; layout,
properties, site settings, tags, policies; create, translate, copy, move, delete a page;
fragments; assets; template structure and layout).

What still leaks Drive: Docs character indexes (`start`/`end`) in blocks, links and images
as Drive URLs and file ids, `docUrl`/`settingsUrl` in the console, Drive's change list and
`modifiedTime` for caching, the trash and version history.

## 3. The interface

One `SiteStore` per site, two halves:

**Read** (build, author reads, catalog, cache):

| Operation | Returns |
|---|---|
| `map()` | the site's entries: `{ id, kind (page, fragment, settings, template, conf, data, asset, folder), path, name, stamp }` |
| `page(id)` | `{ title, blocks, images, links }`, block ids stable, no backend positions |
| `tabs(id)` | `{ tab: rows }` for any configuration |
| `bytes(id)` | an asset, a JSON collection |
| `changes(since)` | ids changed since a mark (Drive: Changes API; Git: `git diff --name-only`) |
| `linkOf(id)`, `idOfLink(value)` | how a page/fragment/asset is written in a cell, and back |
| `openUrl(id)?` | where to open the raw file (Docs, Sheets, GitHub); absent hides the button |

**Write**: the same operations `createAuthorWrites` has today, as an interface. Each
backend implements it its own way; the routes, MCP tools and AI chat call the interface.

## 4. Adapters

**Drive** (first, no visible change): today's code moved behind the interface.
`discover-site` + `parseDocBlocks` answer the read half, `author-write` + `doc-edits` the
write half. Docs indexes stay inside the adapter.

**Files** (a folder on disk, readable): the same folders as a site in Drive, with JSON
where Drive has Docs and Sheets, so one mapper (`discover-site.js`) reads both; a starter
is written there by `files-site.js` (`src/files-store.js`):

```
conf/site.json                       { "site": [["key","value"], ...], "theme": [...] }
conf/templates/page.json             template tabs
content/pages/en/index.json          { "title": "...", "content": [ { "name": "hero", "variants": [...], "id": "a1b2", "rows": [...] } ] }
content/page-settings/en/index.json  properties and layout tabs
content/fragments/header.json
content/data/en/menu.json
content/assets/hero.jpg
```

- A page is one file; a component is one entry with a stable `id` (new: starters have
  none yet, they get one on first save).
- Links are site paths (`{ "link": "Contact", "page": "en/contact" }`), images are file
  names in `content/assets`; both are read as references of the store (`cms-ref:<id>`,
  `doc-content.js refUrl`), the way Drive's links are read, and an asset anywhere is named so.
- Reading: model → IR (reuse `exampleDoc` then `parseDocBlocks` at first; a direct
  converter later). Writing: plain JSON edits, much simpler than Docs indexes.
- This adapter also replaces `FakeDrive` for the demo and many tests over time.

**Git** = Files + synchronization:

- **Save**: write the file and commit locally (one commit per operation, a message the
  person can read: "Edit hero on /en/").
- **Push**: grouped, after a few seconds without changes, and before publishing; a
  "Synced / N changes not sent" state in the top bar.
- **Pull**: when the console opens, every few minutes while open, and before publishing.
  Git merges different files and different components of one file on its own (one
  component per block of lines).
- **Conflict** (two people changed the same component): the console shows both versions
  field by field (title, text, image) side by side; the person keeps one or the other.
- **Publish**: the site's repository is also what GitHub Pages serves: a GitHub Action
  builds on push to the publishing branch, or SeedPage builds and pushes `gh-pages` as
  today. Version history and undo come from Git.
- Sign-in: GitHub device flow, which "Put it online" already uses. No Google account
  needed, so no unverified-app screen and no restricted Drive scopes.

## 5. Phases

1. **Interface + Drive adapter.** No behavior change; all tests stay green. Removes Docs
   indexes, Drive URLs and `docUrl` from everything above the adapter.
2. **Files adapter** on a local folder; `npm start` can open a folder site; starters
   open as they are; the demo runs on it.
3. **Git sync**: commit, push, pull, the sync state, conflicts field by field.
4. **Wizard**: "Where to keep the site: Google Drive or GitHub"; publish from the Git repo.

## 6. Decisions (2026-11-23)

1. Phases 1-4 all before the launch.
2. Files are JSON, as the starters.
3. One repository per site, content and published output.
4. Same product, with a storage choice.

## 7. Git sync as built (phase 3)

- **Git without git installed**: isomorphic-git, as publishing already avoids needing git.
- **Outbox** (`outbox.js`): liteque over better-sqlite3 (ready-made binaries for Windows,
  macOS and Linux, nothing compiled), a file `outbox.db` in the workspace. Jobs are
  "push site X" and "pull site X", safe to repeat; the same job waiting is merged; a job
  asked again while it runs runs once more. Transient failures (no network, 429, 5xx) wait
  2 s, 4 s, 8 s... up to 5 minutes, or what GitHub asked; others stay as the site's error.
- **Commits** (`site-sync.js`): each console operation on a Git site is one commit named
  after it ("Insert /en/"); a push is queued 5 seconds later. A pull runs on start and
  every 5 minutes (it also commits hand edits as "Changes made outside the console", which
  refreshes the preview), and before pushing when GitHub has newer commits.
- **Merge** (`json-merge.js`): three-way over the JSON. A page's components merge by id,
  a settings tab's rows by their first cell; what one side changed is taken. One component
  (or row) changed by both is one conflict: ours stays in the file, both versions go to
  `.git/seedpage-conflicts.json` (never sent to GitHub), and the console shows them field by field to keep
  one, as a commit. An image changed by both is not merged as text: the pull stops with
  `merge_failed`.
- **Console**: a button in the top bar (Synced / N changes not sent / Sending /
  GitHub out of reach / Sign in to GitHub again / N changes to settle) and its panel.
  A folder with Git but no GitHub address shows nothing.
- The token comes from `gitToken(site)` in the service; phase 4 connects it to the GitHub
  sign-in the wizard already does (its scope `public_repo` covers public repositories only).

## 8. Choosing GitHub in the wizard (phase 4)

- The wizard asks "Where to keep the site": Google Drive (needs the Google sign-in) or
  GitHub (offered when this copy has a GitHub OAuth client). Without a Google account the
  sign-in screen offers "Keep the site on GitHub instead".
- Creating on GitHub (`git-site.js`): the GitHub sign-in with a code (as publishing), a new
  public repository under a free name (in the person's account, or in an organization typed
  in the optional "GitHub organization" field, feature 050; GitHub refusing it, as a non-member
  or an organization that restricts OAuth apps, is the `github_owner` error), cloned into `<SeedPage home>/sites/<repo>`, the starter
  written as a folder, "Start the site" committed and sent. The registry keeps the site
  with `folder` and `github: { owner, repo }`; the local service then serves and syncs it.
- Publishing a GitHub site: its address written in `conf/site.json` as a commit, every
  pending commit sent, then the same `putOnline` as Drive sites, built from the folder, into
  the `docs/` folder of the same repository's `main` branch (content at the root, the
  published site in `docs/`).
- Private repositories: see section 10.

## 10. Where a site lives (feature 057, 2026-11-30)

Owner's rule: only the published pages are public by default (as in Adobe Edge Delivery
Services). Spec: `specs/057-site-storage/`.

- Three places in the wizard: **only on this computer** (a folder in `<SeedPage home>/sites/`
  with its own Git history and no remote; no account; for trying SeedPage), **GitHub**, and
  **Google Drive**. One rule says which a registry entry is: `site-registry.js placeOf`.
- GitHub asks who sees the sources. **Private sources** (the default): two repositories, a
  public one for the published pages only (made first, so an organization that refuses
  SeedPage refuses before anything private exists) and a private one for the sources (pages,
  settings, drafts, images, history). GitHub Pages on a free plan publishes only from public
  repositories, which is why there are two; the wizard says so. **Everything public**: one
  repository, as in section 8. Registry: `sources: { owner, repo, private }` and
  `pages: { owner, repo }` (old entries keep `github`, read as both).
- Scopes: `public_repo` stays the default sign-in; `repo` (every private repository of the
  account) is asked only by those who choose private sources, with the reason shown, and kept.
- Names: typed or left empty (free names from the site's name); checked before anything is
  made. A failure halfway names the repositories made (`partial`); trying again uses them,
  recognised as empty and described as SeedPage's, instead of refusing their names (deleting
  them would need the `delete_repo` code at a bad moment).
- Publishing writes the built pages only to the pages repository; the address goes into the
  sources. A site only on this computer is moved before it can go online (`move_first`).
- The way out of this computer, from the list of sites: **Move to GitHub** (the same choices;
  the folder stays, its history is sent to an empty sources repository) and **Move to Google
  Drive** (`files-site.js folderPackage` reads the folder back as a starter package, the Drive
  writer writes it, with policies, resources, tags and images in subfolders; the folder goes
  to the site trash). Every starter builds to the same pages from its folder and from Drive,
  apart from image addresses (`folder-to-drive.test.js`).
- Publishing to Cloudflare Pages is the next feature: both GitHub Pages and Cloudflare Pages
  are always offered (owner requirement), so the pages repository is a publishing target, kept
  apart from where the sources live.

## 9. Collections in the console (T014, T015)

- A "Data" section lists the site's collections (`content/data`) and edits one as a table:
  values changed in place, rows added, moved and removed, a column of images (by its name,
  or every value an image file) chosen from the site's images. Saved whole into its own
  file (`collections.js`): a Sheet's first tab, or the JSON with its wrapper and number and
  true/false types kept. Same for Drive and folder sites; on a Git site one commit.
- Columns are kept as they are (no adding or renaming them in the console), and a new
  collection is not made there.
- Merging: a collection's items match by their first field (a dish's name), so two people
  changing different items both keep theirs; one item changed by both is one conflict,
  shown by its field names.
