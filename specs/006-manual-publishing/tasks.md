---
description: "Task list for manual publishing from a browser toolbar"
---

# Tasks: Manual Publishing from a Browser Toolbar

**Input**: design documents in `specs/006-manual-publishing/` (plan, research, data model,
HTTP contract, quickstart).

**Tests**: mandatory (constitution IV).
- Each task writes its failing tests first.
- Each task ends with `npm run test:coverage` green and one atomic commit (single-line
  English message, no trailers).
- New texts and warning codes go into every locale catalog in the same commit.
- Network, Drive, git and Google sign-in are always injected ports, faked in tests.

## Format: `[ID] [P?] [Story] Description`

---

## Phase 1: Setup

- [X] T001 Extend the multi-site file in src/config.js (or a new src/sites-config.js if
  `config` would take a second responsibility).
  - **Fields**: `origins` (list of `https://` origins) and `targets.preview` /
    `targets.live`, each `{ repo, branch, url, draft? }`.
  - **Validation**:
    - `url` must be `https://`;
    - `branch` must be a valid git ref name;
    - the preview and live targets must differ.
  - **Errors**: `invalid_sites_config` CLI texts with the offending site.
  - **Compatibility**: today's `{ name, root, out }` entries stay valid.
  - Tests in the matching test file; `sites.example.json` updated.
- [X] T002 [P] Service settings in src/config.js, the only reader of environment variables.
  - **Settings**:
    - port;
    - sites file path;
    - OAuth client ID of the extension;
    - extension ID;
    - deploy token (variable name only; the value is never logged);
    - history backend (`fs` or `gcs`) and its location.
  - Missing required settings give `missing_service_setting` errors.
  - Tests.

---

## Phase 2: Foundational (blocks every story)

- [X] T003 src/site-resolver.js: `createSiteResolver({ sites, discoverSite, clock, ttlMs = 60000 })`.
  - **Interface**: `resolveFile(fileId)` and `resolvePath(site, path)` return the Resolution
    of data-model.md (kind, path, `pageUrls`), or `null`.
  - **Rules**:
    - discover results are cached per site for the TTL;
    - every site is searched for a file ID;
    - `index` Docs map to their folder path, exactly as the build does (reuse `discover`,
      no second path rule).
  - Tests with a fake `discoverSite` and clock (cache hit, expiry, unknown file, fragment,
    template, config).
- [X] T004 src/build-queue.js: `createBuildQueue({ run, clock, ids })`, one lane per
  `site/target`. `enqueue(key, request)` returns `{ id, joined }`.
  - **Joining**: with no run active, starts one; while a run is active, a request equal in
    kind joins it (same result).
  - **Follow-up**: any other request goes to the single pending follow-up run, which serves
    every request that arrived meanwhile.
  - **Lookup**: `get(id)` returns status and result, kept one hour.
  - Tests with a controllable `run` (deferred promises): join, follow-up, independent lanes,
    failure propagation, expiry.
- [X] T005 [P] src/history-fs.js: the history port (`append(entry)` and
  `latest(site, limit)`), as JSON lines per site in a directory.
  - Entries never contain tokens (tested by appending an entry with an `authorization`
    field and checking it is stripped).
  - Tests in a temporary directory.

---

## Phase 3: User Story 3 - only allowed people, one build at a time (P1) 🎯 security first

- [X] T006 [US3] src/auth-google.js: `createGoogleAuth({ clientId, fetchJson, clock })`.
  - **Check**: `verify(accessToken)` queries Google's token information endpoint (injected
    `fetchJson`).
    - It requires `aud`/`azp` equal to `clientId`, an unexpired token and `email_verified`.
    - It returns `{ email }`, or throws `unauthenticated` with a reason.
  - **Cache**: the answer is kept until the token expires, keyed by a hash of the token,
    never the token itself.
  - Tests: wrong audience, expired, unverified email, cache hit, fetch failure.
- [X] T007 [US3] src/capability.js: `createCapability({ driveAsUser })`.
  - `capabilityOf(token, rootFolderId)` calls `files.get(fields=capabilities)` with the
    editor's token.
  - **Result**: `none` (404 or 403), `preview` (readable) or `publish` (`canEdit`).
  - Tests with a fake Drive answering each case.
- [X] T008 [US3] src/build-service.js: `createBuildService({ sites, resolver, auth, capability, queue, history, clock })`.
  - **Interface**: `request({ token, site, target, path })` and `status(id)`.
  - **Order**: authenticate → find the site (`unknown_site`) → capability (`forbidden`
    when `live` needs `publish`, or on `none`) → enqueue.
  - Every outcome, including refusals, is appended to the history with the reason and
    without the token.
  - Tests for every refusal path, join and history entries (FR-009, FR-010, FR-011,
    FR-014).

**Checkpoint**: the service core refuses outsiders and serializes builds, with no HTTP and
no git yet.

---

## Phase 4: User Story 1 and 2 - Preview and Publish (P1) 🎯 MVP

- [X] T009 [US1] src/build-runner.js: `createBuildRunner({ git, build, writeFiles, readState, tmpDir, token })`.
  - **One run per target**:
    1. shallow-clone the target branch into a fresh directory;
    2. read the previous `build-state.json`;
    3. run `build` (draft for preview);
    4. write the files;
    5. commit and push through the existing `createGitPublisher`.
  - **Result**: `{ status: published | unchanged | failed, pages, warnings, commit, error }`.
  - **Guarantee**: any failure before the push leaves the branch untouched, and the work
    directory is always removed.
  - **Token**: passed through `GIT_ASKPASS` or an `http.extraHeader` environment variable,
    never in the remote URL or logs.
  - Tests with a fake `git` exec and fake build: success, unchanged, build error, push
    rejected (no retry: a single service instance is the only writer of a target
    branch), cleanup.
- [X] T010 [US1] src/http-api.js: a pure handler,
  `handle({ method, path, query, headers, body }) -> { status, headers, body }`, for every
  route in contracts/http-api.md.
  - **Responses**: JSON errors `{ error: { code } }`.
  - **CORS**: allow-list (extension origin and configured site origins), with preflight;
    other origins get no CORS headers and 403 before authentication (FR-017).
  - **Limits**: body capped at 8 KB; `history` limit at most 50.
  - Tests per route and per error code.
- [X] T011 [US2] src/serve.js: the `node:http` entrypoint wiring config, resolver
  (`discover` with the builder account), auth, capability, queue, runner, history and the
  handler.
  - Startup errors are translated by `cli`; the server shuts down gracefully on SIGTERM.
  - `npm run serve` script.
  - In-process test: start on port 0, call `/v1/sites`, stop.
- [X] T012 [US2] Publish confirmation and result texts in the catalogs
  (`extension.publish.confirm`, `extension.status.*`, `service.error.*`, en and pt-BR);
  catalog test green.

**Checkpoint**: `curl` with a valid token previews and publishes the sample site.

---

## Phase 5: Extension (US1, US2, US4)

- [X] T013 [US1] scripts/build-extension.js and `npm run build:extension`.
  - It copies `src/i18n.js` and the `extension.*` and `editor.warning.*` keys of every
    catalog into `extension/generated/` as browser scripts, under a header saying the files
    are generated.
  - Test: the generated catalog has every key in every language.
- [X] T014 [US1] extension/toolbar-model.js: a pure state machine.
  - **States**: idle → confirming (publish only) → queued → running → published,
    unchanged or failed; plus signedOut and hidden.
  - **Inputs**: resolution, capability, build status, account.
  - **Outputs**: the visible buttons (FR-003), the texts and the warning list with Doc
    links.
  - Node tests.
- [X] T015 [US1] extension/toolbar.js: renders the model in a shadow root.
  - Buttons with accessible names; keyboard order; a polite live region for progress and
    results (FR-007); a dismissable panel listing warnings with links to their Docs.
  - Fake-DOM tests.
- [X] T016 [US1] extension/background.js: the service worker.
  - **Sign-in and token**: through `launchWebAuthFlow` (`prompt=select_account`); account
    switching; the token kept in memory only.
  - **Service calls**: answers content-script messages (resolve, request, status, history)
    with the service URL from options, polling every 2 s, and resumes running builds from
    `chrome.storage.session`.
  - Tests with fake `chrome` and `fetch`.
- [X] T017 [US4] extension/content.js and extension/manifest.json (MV3).
  - **Script injection**:
    - content scripts for Docs and Sheets;
    - site pages registered after granting optional host permissions for the origins from
      `/v1/sites`.
  - **Behavior**:
    - the file ID is read from the Docs URL and the page path from `location`;
    - Open page and Open in Drive (FR-001 to FR-003);
    - a "saving" hint when Docs shows unsaved changes.
  - Tests for URL parsing and the message flow.
- [X] T018 [US4] extension/options.html and extension/options.js: service URL, account and
  "grant access to site pages"; texts from the catalogs. Fake-DOM tests.

---

## Phase 6: User Story 5 - history (P2)

- [X] T019 [US5] src/history-gcs.js: the same port on a storage bucket through `googleapis`.
  - One object per entry; `latest` lists by prefix, newest first.
  - Tests with a fake storage client.
- [X] T020 [US5] History view in the toolbar for people who can publish: the last 10 entries
  with requester, time, kind and outcome. Model and fake-DOM tests.

---

## Phase 7: Real run and polish

- [ ] T021 Real run (after confirmation for every external change):
  - scratch repository with `preview` and `live` branches for Senda;
  - service run locally against the real Drive;
  - extension loaded unpacked;
  - quickstart.md steps 1 to 7 in Chrome, including a second account and two simultaneous
    Publish presses;
  - findings recorded in docs/design/sample-site.md.
- [X] T022 [P] Docs:
  - README: service, extension and commands;
  - docs/design/security.md: scopes, deploy token, CORS, token handling;
  - docs/design/distribution.md: OAuth verification for the restricted scope, extension
    distribution;
  - docs/design/governance.md: the history as the audit seed;
  - docs/design/delivery.md: preview target;
  - CLAUDE.md: module list.
- [X] T023 Cloud Run deploy guide (manual, confirmed step): single instance, builder service
  account, deploy token from Secret Manager, bucket lifecycle for 90 days.
  `npm run test:coverage` passes, and the threshold is raised if branch coverage rose.

## Dependencies

Setup → Foundational → US3 (security core) → US1/US2 (runner, HTTP, serve) → extension →
US5 → real run and docs.

T002, T005 and T022 can run in parallel with their neighbors. The extension tasks depend
only on the HTTP contract, so T013 to T015 can start once T010 is done.
