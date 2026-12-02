# Research: Where a site lives

## R1. A site only on this computer

**Decision**: a folder site in SeedPage home's `sites/` written with `starterFolder` +
`writeFolder` (as GitHub sites are), then `git-repo.init()` without a remote. `git-repo.js`
already documents that without GitHub's address `push` and `pull` do nothing, and
`site-sync.js` already treats such a site as one with no state to sync; edits become commits
through the same store wrapper.

**Rationale**: no new storage code; history (FR-003) comes free and is what "Move to GitHub"
sends (FR-010).

**Alternatives**: a plain folder without Git (no history to keep when moving; a second kind
of folder site to maintain).

## R2. Private sources on GitHub: scopes

**Finding**: the device sign-in asks `public_repo` (`github-device.js`), which cannot create
or write private repositories. Deleting uses a one-time code with `delete_repo`
(`site-trash.js`, `githubOnce`).

**Decision**: "Everything public" keeps `public_repo`. "Private sources" asks `repo` the
first time it is needed, with the same code flow; the saved token remembers its scope and a
token without `repo` asks again (one code, explained: "GitHub asks again because the site's
sources go to a private repository").

**Rationale**: least privilege (constitution VI): `repo` reaches every private repository of
the account, so it is asked only by the people who choose private sources.

**Alternatives**: always `repo` (more than most people need); a GitHub App with per-repository
access (better scoping, but a second app to register and install; recorded as a later option
in `docs/design/distribution.md`).

## R3. Order of creation and failures

**Finding**: deleting a repository needs `delete_repo`, a separate code; asking it to clean up
after a failure is a bad moment for a second code.

**Decision**: check everything before creating anything: both names free in the owner, names
different, and the owner accepts SeedPage (a repository listing call). Create the pages
repository first (public, empty), then the sources repository (private), then push. If a
later step fails, the error names the repositories made in this attempt; the wizard keeps
them in the pending request and a retry reuses them when they are still empty and carry
SeedPage's description. No site enters the list until the first push succeeded.

**Spec impact**: FR-008 and SC-005 are reworded from "removed" to "reused on retry and named
in the error" (no surprise second code); updated in `spec.md`.

## R4. Moving a local site to GitHub with its history

**Decision**: `createRepo` gains `init: false` (no README commit, an empty repository), and
`git-repo` gains `setRemote(url)`; the move creates the repositories as in R3, sets the remote
on the existing folder and pushes every commit. The registry entry keeps its `root` (the same
folder), so the open author interface goes on working.

**Alternatives**: clone into a new folder and copy files (loses history, changes `root`).

## R5. Moving a local site to Google Drive

**Finding**: the folder layout (`files-store.js`) is the starter package layout with
`content/` and `conf/` prefixes, plus files the author interface adds that starters do not
have: `conf/policies.json`, `conf/resources.json`, `content/tags.json`, assets in subfolders.
`drive-writer.js writeStarterSite` writes pages, fragments, items, templates, models, page and
fragment settings, data and images (by file name) but not policies, resources or tags.

**Decision**: a pure `folderPackage(files)` (the inverse of `starterFolder`, in
`files-site.js`) turns the folder into a package with `conf.policies`, `conf.resources`,
`tags` and images keyed by their path under `content/assets`; `writeStarterSite` learns to
write those three Sheets and asset subfolders. The move is `google-setup.create({ pkg })` with
the site's own values, a build of both sides compared, and only then the registry switch and
the local folder to the site trash.

**Verification**: SC-004 by a test that, for every starter, writes the folder, converts it
into the fake Drive and compares the built pages (Drive addresses normalized); plus one site
with tags, policies, resources and a nested asset edited through the author interface.

**Alternatives**: copying through the store interface (each author write replayed): many more
Drive calls and no single place that knows the layout.

## R6. Where a site lives and where it is published

**Finding**: registry entries today: Drive `{ root, folderUrl, github? }` (github = the pages
repository after the first publish); GitHub `{ root, folder, folderUrl, github }` (one public
repository). Two modules derive "storage" each their own way (`hub-routes.js` from
`folderUrl`, `wizard-actions.js` from `github`): a duplicated rule.

**Decision**: one function `placeOf(site)` in `site-registry.js` returns
`{ place: 'local' | 'github' | 'drive', sources?: { owner, repo, private }, pages?: { owner, repo } }`,
reading old entries unchanged (folder + github = github public, sources and pages the same;
folder alone = local). New entries store `sources` and `pages` explicitly. Publishing reads
`pages` (never `sources`) and records `online: { target: 'github-pages', url }`, so a
Cloudflare target is a new `target`, not a new kind of site (FR-009).

## R7. Wizard wording

Plain text, in every locale; the GitHub explanation is a short paragraph with two lines:
"Private repository: your pages, settings, drafts, images and their history. Only you and
the people you invite see it." and "Public repository: only the published pages. GitHub
Pages on a free plan publishes only from public repositories."
