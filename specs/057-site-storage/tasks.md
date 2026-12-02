# Tasks: Where a site lives

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/wizard-api.md](contracts/wizard-api.md)

**Tests**: required (constitution IV, test-first). Each test task is written and seen failing before its implementation task.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [X] T001 Read `src/site-registry.js`, `src/wizard-actions.js`, `src/hub-routes.js`, `src/git-site.js`, `src/online-setup.js`, `src/put-online.js`, `wizard/wizard.js`, `author/sites.js` and note every place that derives a site's storage from `folder`, `folderUrl` or `github` (list in the PR description)

## Phase 2: Foundational (blocks every story)

- [X] T002 Test `placeOf(entry)` in `src/site-registry.test.js` for every row of the data-model table: local (folder only), old GitHub (folder + github: public, sources = pages), new GitHub (folder + sources + pages), Drive with and without a pages repository (`pages` or old `github`)
- [X] T003 Implement `placeOf` in `src/site-registry.js` returning `{ place, sources?, pages?, online? }`
- [X] T004 Replace the storage rules in `src/hub-routes.js` (line `storage: s.folder ? ...`) and `src/wizard-actions.js` (`storage: s.folder ? ...`) with `placeOf`, sending `place`, `sources`, `pages`, `online` per site as in contracts/wizard-api.md `GET /api/state`; update `src/hub-routes.test.js` and `src/wizard-actions.test.js`
- [X] T005 Keep `wizard/wizard.js` and `author/sites.js` working with the new `place` field (old `storage` values mapped: `git` -> `github`, `folder` -> `local`)

**Checkpoint**: `npm run test:coverage` green; nothing visible changed. Note: the UI keeps the existing `storage` vocabulary (`folder` = this computer, `git`, `drive`); `placeOf` returns `{ storage, sources, pages }`.

## Phase 3: User Story 1 - Try SeedPage on this computer (P1) MVP

**Independent test**: with no Google or GitHub adapters, create a local site from a starter, edit a page, list shows "This computer".

- [X] T006 [P] [US1] Test `createLocalSite({ pkg, values, images, sitesDir })` in `src/git-site.test.js`: folder written with `starterFolder`, a first commit "Start the site", no remote (`hasRemote()` false), free folder name on a clash
- [X] T007 [US1] Implement `createLocalSite` in `src/git-site.js` (`freeFolder`, `writeFolder`, `git-repo.init()` without url)
- [X] T008 [US1] Test in `src/wizard-actions.test.js`: `create({ storage: 'local' })` registers `{ name, root: dir, folder: dir, starter }` with no `github`/`sources`, builds through `buildFolder`, and calls neither `setup` nor `github`; `state().storages` includes `local` with and without a GitHub client
- [X] T009 [US1] Implement the `local` branch of `create` and `storages` in `src/wizard-actions.js`, with progress code `creatingFolder`
- [X] T010 [US1] Test in `src/site-sync.test.js` (or the store wrapper's test) that an edit on a local site makes a readable commit and nothing is sent (already covered: `git-repo.test.js` "a folder without GitHub yet keeps its commits"; `site-sync.js` wraps any folder with `.git`)
- [X] T011 [US1] Test and implement `publish` on a local site answering error `move_first` without calling GitHub, in `src/wizard-actions.js` and `src/wizard-routes.js` (error code listed)
- [X] T012 [US1] Wizard place step: third radio `local` in `wizard/index.html`, its hint (for trying SeedPage, nobody else sees it, no copy elsewhere, can move to GitHub or Drive later), default choice `local` when neither account is connected, in `wizard/wizard.js`
- [X] T013 [P] [US1] Texts in `locales/en.json`, `locales/pt-BR.json`, `locales/es.json`: `wizard.customize.storageLocal`, `wizard.customize.storageLocalHint`, `wizard.progress.creatingFolder`, `wizard.error.move_first`, list label `hub.place.local` (whatever key family the list uses)
- [X] T014 [US1] Site list row shows "This computer" for `place: 'local'` in `author/sites.js`

**Checkpoint**: a local site can be created in the wizard and edited; gate green.

## Phase 4: User Story 2 - GitHub with private sources (P1)

**Independent test**: against a fake GitHub, private sources make a private sources repository and a public empty pages repository; publishing writes only to the pages one.

- [X] T015 [P] [US2] Test in `src/github.test.js`: `createRepo(name, description, org, { private, init })` sends `private` and `auto_init` as given (defaults: public, init true); `isEmpty(owner, repo)` true for a repository with no commits or only SeedPage's first README commit
- [X] T016 [US2] Implement the options and `isEmpty` in `src/github.js`
- [X] T017 [P] [US2] Test in `src/github-device.test.js` / `src/online-setup.test.js`: the saved token keeps its scope; a call needing `repo` with a `public_repo` token asks a new code with the reason `privateSources`
- [X] T018 [US2] Implement scope per call and the saved scope in `src/github-device.js` and `src/online-setup.js` (`githubSession` gains `scope`)
- [X] T019 [US2] (dropped: empty name fields are filled with free names by `createGitSite`, so the wizard needs no GitHub code just to suggest names) Test the `names` job in `src/wizard-actions.test.js`: `{ owner, name }` -> free `pagesRepo` (`<slug>`) and `sourcesRepo` (`<slug>-source`) via `freeName`
- [X] T020 [US2] Implement `names` in `src/wizard-actions.js` and its job in `src/wizard-routes.js`
- [X] T021 [US2] Test `createGitSite` with `visibility: 'private'` in `src/git-site.test.js`: checks both names free and different before creating anything (`repo_taken`, `same_repo`); organization refusal before any repository; creation order pages (public, init) then sources (private, init) then clone, write, commit, push to sources only; nothing pushed to the pages repository
- [X] T022 [US2] (reuse needs no memory: a taken name whose repository is empty and carries SeedPage's description is used again) Test the failure after the first repository in `src/git-site.test.js` / `src/wizard-actions.test.js`: error `partial { repos }`, no registry entry; the retry with the same request reuses the empty SeedPage repositories instead of `repo_taken`
- [X] T023 [US2] Implement visibility, the two repositories, checks, order and reuse in `src/git-site.js`; registry entry `{ sources: { owner, repo, private: true }, pages: { owner, repo } }` in `src/wizard-actions.js`
- [X] T024 [US2] Test `visibility: 'public'` keeps today's single repository (registry entry unchanged: `github`, read by `placeOf` as sources = pages, public)
- [X] T025 [US2] Test in `src/online-setup.test.js` / `src/put-online.test.js`: publishing a private-sources site sends the build to `pages` only (never to `sources`), writes the address in the sources folder and pushes it to the sources repository, and keeps the pages repository apart from the sources (`online.target` is added with the second target, Cloudflare Pages)
- [X] T026 [US2] Implement: `putOnline` takes the pages repository from `placeOf(site).pages` (created when missing, as for Drive sites today), registry stores `online` in `src/online-setup.js`, `src/put-online.js`, `src/wizard-actions.js`
- [X] T027 [US2] Wizard GitHub section in `wizard/index.html` / `wizard/wizard.js`: visibility radios (Private sources default, Everything public), two name fields filled by `names`, owner field reused, the explanation paragraph (R7) shown with private sources, errors `repo_taken`, `same_repo`, `partial` shown with their repositories
- [X] T028 [P] [US2] Texts in every locale: `wizard.customize.visibility`, `visibilityPrivate`, `visibilityPrivateHint`, `visibilityPublic`, `visibilityPublicHint`, `sourcesRepo`, `pagesRepo`, `whyTwo`, `whySources`, `whyPages`, `wizard.progress.creatingRepo` with `{ private }`, scope reason `privateSources`, errors `repo_taken`, `same_repo`, `partial`; update `storageGitHint` (no longer "a public repository")

**Checkpoint**: private and public GitHub sites created and published against fakes; gate green.

## Phase 5: User Story 3 - Move a local site to GitHub (P2)

- [X] T029 [P] [US3] Test `setRemote(url)` in `src/git-repo.test.js`: a local repository with three commits gets the address and `push` sends all three to an empty remote
- [X] T030 [US3] Implement `setRemote` in `src/git-repo.js`
- [X] T031 [US3] (in `src/git-site.test.js` and `src/wizard-actions.test.js`: the move shares `withRepos` with creation; `site_busy` not needed, the move does not touch the folder's files) Test `moveToGitHub` in `src/site-move.test.js`: only for `place: 'local'` (`not_local`), waits for or refuses a running build (`site_busy`), same checks and order as T021 with `init: false` for the sources repository, remote set on the same folder, history pushed, registry entry updated in place (same `root`), failure leaves the entry unchanged
- [X] T032 [US3] (in `src/git-site.js`; the hub's site jobs pass `move` with the repository choices) Implement `src/site-move.js` `moveToGitHub` and the `move` job (`to: 'git'`) in `src/wizard-actions.js` / `src/wizard-routes.js`

## Phase 6: User Story 4 - Move a local site to Google Drive (P2)

- [X] T033 [P] [US4] Test `folderPackage(files)` in `src/files-site.test.js`: for every starter, `folderPackage(starterFolder(pkg))` gives back the package's pages, fragments, items, templates, models, settings, data and images; plus `conf/policies.json`, `conf/resources.json`, `content/tags.json` and `content/assets/photos/a.jpg` kept
- [X] T034 [US4] Implement `folderPackage` in `src/files-site.js` (the one inverse of `starterFolder`)
- [X] T035 [P] [US4] Test in `src/drive-writer.test.js`: `writeStarterSite` writes `policies`, `resources` (conf) and `tags` (content) Sheets when the package has them, and images under their subfolders in `assets`, with `{ image: "photos/a.jpg" }` resolving
- [X] T036 [US4] Implement those in `src/drive-writer.js`
- [X] T037 [US4] (in `src/folder-to-drive.test.js`, through `starterSite`, the fake Drive's writer of the same package) Test the round trip for every starter in `src/site-move.test.js`: folder site -> `folderPackage` -> fake Drive; builds of both equal page by page after normalizing Drive addresses (SC-004); and one edited site (tags, policies, resources, nested asset, a page added in the author interface)
- [X] T038 [US4] (in `src/wizard-actions.test.js`; not done: `site_busy` and naming a half-written Drive folder `(unfinished)`: a failed move leaves the folder site unchanged and Drive's folder under the site's name) Test `moveToDrive` in `src/site-move.test.js`: `not_local`, `site_busy`, `convert_blocked { what }` for anything `folderPackage` cannot carry, success = new registry entry (Drive root, same name), old folder through `trash.moveToTrash`, failure = local entry and folder unchanged and the partial Drive folder named `<name> (unfinished)`
- [X] T039 [US4] (in `src/wizard-actions.js` `move`; no `site-move.js`) Implement `moveToDrive` in `src/site-move.js` and the `move` job (`to: 'drive'`, Google sign-in as in `create`)
- [X] T040 [P] [US3] [US4] Texts in every locale: `hub.move.github`, `hub.move.drive`, progress `movingHistory`, `convertingSite`, errors `not_local`, `site_busy`, `convert_blocked`

## Phase 7: User Story 5 - See where each site lives (P3)

- [X] T041 [US5] Test in `src/hub-routes.test.js`: each site row carries `place`, `sources.url`, `pages.url`, `online.url`; private flag on `sources`
- [X] T042 [US5] Site list in `author/sites.js` / `author/sites.html`: place label (This computer / GitHub, private sources / GitHub, everything public / Google Drive), links to each repository marked private or public, and on local sites the two "Move to" actions running the `move` job with the GitHub choices of T027
- [X] T043 [P] [US5] Texts in every locale: `hub.place.*`, `hub.repo.private`, `hub.repo.public`

## Phase 8: Polish

- [X] T044 [P] `docs/design/storage.md`: the three places, the two-repository rule and why, scopes; link from `docs/design/basic-edition.md` wizard section
- [X] T045 [P] `README.md` module table: `site-move.js`, new functions in `git-site.js`, `files-site.js`
- [X] T046 (steps 1 and the list's move dialog checked in an isolated SeedPage; steps 2 to 4 need real GitHub and Drive: the owner's) Browser check through `npm start`'s list of sites (memory: test in SeedPage): steps 1 and 5 of quickstart.md; steps 2 to 4 only with the owner's go-ahead
- [X] T047 `npm run test:coverage` green; Lighthouse not needed (no published markup change)

## Dependencies & Execution Order

- Phase 2 blocks everything.
- US1 (Phase 3) is the MVP and needs only Phase 2.
- US2 (Phase 4) needs Phase 2; independent of US1 except the shared wizard step (T012 before T027).
- US3 needs US1 (a local site) and US2 (T016, T021 checks and order).
- US4 needs US1.
- US5 needs Phase 2; its move actions need US3 and US4.

## Parallel Opportunities

- T006, T013 in US1; T015, T017, T028 in US2; T029 with T033 and T035 (different files).
- US3 and US4 can proceed in parallel after US1 and US2.

## Implementation Strategy

1. Phases 1 to 3: local sites, merged alone (the SeedPage website can start locally).
2. Phase 4: private sources, merged alone.
3. Phases 5 and 6: the two ways out.
4. Phase 7 and polish.

Each phase is its own PR after the local gate.
