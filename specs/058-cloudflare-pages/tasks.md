# Tasks: Publish on Cloudflare Pages too

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/publish-api.md](contracts/publish-api.md)

**Tests**: required (constitution IV, test-first). Each test task is written and seen failing before its implementation task.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [X] T001 Add `@noble/hashes` 1.8.0 (exact) to `package.json` dependencies and the lockfile; check `require('@noble/hashes/blake3')` works in CommonJS

## Phase 2: Foundational (blocks every story)

- [X] T002 [P] Test `HOSTS` and `hostOf(entry)` in `src/site-registry.test.js`: `host` when present; `github-pages` for an old entry with `url`; `null` for a site never online
- [X] T003 Implement `HOSTS = ['github-pages', 'cloudflare-pages']` and `hostOf` in `src/site-registry.js`
- [X] T004 [P] Write `fixtures/cloudflare-fake.js`: in-memory accounts, projects (`subdomain`), upload JWTs, asset store keyed by hash, deployments (manifest, `_headers`, `_redirects`); token rules (valid, no Pages permission -> 403, unknown -> 401); `fetch`-compatible handler; a file is served only when its hash is the BLAKE3 rule's (research R2); `--serve` runs it on a port for `npm start` checks
- [X] T005 [P] Test `fileHash(path, bytes)` in `src/cloudflare.test.js`: BLAKE3 of base64 text + extension without the dot, 32 hex characters; a known vector
- [X] T006 Test `createCloudflare({ token, fetch, api })` in `src/cloudflare.test.js` against the fake: `verify`, `accounts`, `project` (null on 404), `createProject`, `deploy` (upload token, check-missing, upload buckets of at most 5000 files / 40 MiB, upsert-hashes, multipart deployment with `_headers` and `_redirects` as files, not assets); a second deploy with one file changed uploads only it; 401 -> `cloudflare_token_invalid`, 403 -> `cloudflare_permission`, other -> `cloudflare_failed`; three tries per bucket on 5xx
- [X] T007 Implement `src/cloudflare.js` (the only module speaking Cloudflare's API; fetch injected)
- [X] T008 [P] Test `pagesLimits(files)` in `src/cloudflare-online.test.js`: 20,000 files -> `cloudflare_too_many_files { count, max }`; a file over 25 MiB -> `cloudflare_file_too_big { path, max }`; `_headers` over 100 rules or a line over 2,000 characters -> warnings `cloudflare_headers_rules`, `cloudflare_headers_line`
- [X] T009 Implement `pagesLimits` in `src/cloudflare-online.js`
- [X] T010 Read `SEEDPAGE_CLOUDFLARE_API` in `src/config.js` (default `https://api.cloudflare.com/client/v4`) and add `files.cloudflare` (`cloudflare.json`) in `src/google-clients.js`, with tests

**Checkpoint**: `npm run test:coverage` green.

## Phase 3: User Story 1 - Put a site online on Cloudflare Pages (P1) MVP

**Independent test**: against the fake, a Drive site published to Cloudflare: token asked once, project made, every file arrives, address recorded; published again after one page changed: only that page's files sent.

- [X] T011 [P] [US1] Test `cloudflareSession({ file, makeCloudflare })` in `src/cloudflare-session.test.js`: `connect(token)` verifies and keeps `{ token, account }` (one account), answers `{ accounts }` and keeps nothing for several until `connect(token, account)`; a refused token keeps nothing; `state()` never returns the token; `forget()` empties the file; `withCloudflare(work)` throws `cloudflare_token_needed` with no token, and on 401/403 from Cloudflare empties the file and throws `cloudflare_token_needed`
- [X] T012 [US1] Implement `src/cloudflare-session.js` (file through `local-secrets`, mode 0600)
- [X] T013 [US1] Test `putOnCloudflare({ site, cloudflare, account, setAddress, buildSite, say })` in `src/cloudflare-online.test.js`: project under a free name from the site's name (`bistro`, `bistro-2` when taken and not the site's), never into a project the site does not record; address `https://<subdomain>/` written before building; limits checked before any upload; progress `cloudflareProject`, `settingAddress`, `building`, `cloudflareChecking`, `cloudflareUploading`, `cloudflareDeploying`; a recorded project gone (404) -> `cloudflare_project_gone`; returns `{ project, account, url }`
- [X] T014 [US1] Implement `putOnCloudflare` in `src/cloudflare-online.js`, sharing `freeName` with `src/put-online.js` (taking an `exists(name)` check)
- [X] T015 [US1] Test `createOnline` in `src/online-setup.test.js`: `host: 'cloudflare-pages'` publishes through `putOnCloudflare` without any GitHub session (Drive site, folder site with its address committed); `github-pages` unchanged; a local-only site -> `move_first`
- [X] T016 [US1] Implement the host choice in `src/online-setup.js` (`createOnline(...)(site, say, { host })`)
- [X] T017 [US1] Test in `src/wizard-actions.test.js`: `online(root, say, { host: 'cloudflare-pages' })` records `host`, `cloudflare { project, account }`, `url`; a first publish without host -> `no_host`; `cloudflare.connect/state/forget` pass through
- [X] T018 [US1] Implement in `src/wizard-actions.js`; routes in `src/wizard-routes.js` (job `online` with `host`; `GET/POST/DELETE /api/cloudflare`, same-origin writes) with tests in `src/wizard-routes.test.js`
- [X] T019 [US1] Wire in `src/wizard-server.js`: `cloudflareSession` with `files.cloudflare`, `createCloudflare` with the configured API address
- [X] T020 [US1] Test and implement in `src/publish-routes.js`: GET answers `{ url, host, hosts, cloudflare: { connected } }`; POST takes `{ host }`; `/seedpage/api/cloudflare` GET/POST/DELETE; Cloudflare refusals map to their codes
- [X] T021 [US1] Wizard done step (`wizard/index.html`, `wizard/wizard.js`, `wizard/wizard.css`): host choice (two radios, one sentence each), Cloudflare token steps (link to `https://dash.cloudflare.com/profile/api-tokens`, "Create custom token", permission Account › Cloudflare Pages › Edit, what it allows), paste field, account choice when several; then the publish job
- [X] T022 [US1] Author publish panel (`author/publish.js`, `author/api.js`, `author/author.css`): the same host choice and token steps on the first publish
- [X] T023 [US1] Texts in `locales/en.json`, `pt-BR.json`, `es.json`: host names and sentences, token steps, progress codes, error codes (`cloudflare_token_needed`, `cloudflare_token_invalid`, `cloudflare_permission`, `cloudflare_failed`, `cloudflare_project_gone`, `cloudflare_too_many_files`, `cloudflare_file_too_big`, `no_host`)

**Checkpoint**: US1 works end to end against the fake; `npm run test:coverage` green.

## Phase 4: User Story 2 - Choose the host, and switch later (P1)

**Independent test**: a site on GitHub Pages switched to Cloudflare: the next publish goes only to Cloudflare, the address is the `pages.dev` one, the old GitHub address reported as left online; a failed switch leaves the site on GitHub with its `domain` written back.

- [X] T024 [US2] Test in `src/online-setup.test.js` / `src/wizard-actions.test.js`: switching host publishes only on the new host; on success `host`, `url` and `cloudflare` change and the result carries `left` (the old address); the GitHub repository fields are kept; on failure the registry is unchanged and `setAddress` is called again with the old address
- [X] T025 [US2] Implement the switch in `src/online-setup.js` and `src/wizard-actions.js` (progress `switched { from, left }`)
- [X] T026 [US2] Publish panel: "Switch to Cloudflare Pages / GitHub Pages" with what happens to the old copy; done message with the old address (`author/publish.js`, locales)

**Checkpoint**: `npm run test:coverage` green.

## Phase 5: User Story 3 - See and manage where a site is published (P2)

- [X] T027 [P] [US3] `src/hub-routes.js` sends `host` per site (test in `src/hub-routes.test.js`); `author/sites.js` shows the address with its host
- [X] T028 [US3] Publish panel shows the address with its host and, when a token is kept, "Forget the Cloudflare token" (DELETE `/seedpage/api/cloudflare`); texts in every locale

## Phase 6: Polish

- [X] T029 [P] `docs/design/delivery.md`: Cloudflare Pages target as built (Direct Upload, one host per site, switching, limits); README module table (`cloudflare`, `cloudflare-online`, `cloudflare-session`)
- [X] T030 Run quickstart in `npm start` (isolated home) against `node fixtures/cloudflare-fake.js --serve`: choose Cloudflare, paste token, publish, switch, forget
- [X] T031 `npm run test:coverage` and `npm run lighthouse` (published markup unchanged expected), then PR and merge

## Notes from implementation

- A recorded project deleted on Cloudflare by hand is made again under the same name (`cloudflareProjectAgain`) instead of stopping with `cloudflare_project_gone`.
- A first publish with no host chosen goes to GitHub Pages (as the CLI and old entries do); `no_host` was dropped.
- The token routes are `POST …/cloudflare` and `POST …/cloudflare/forget` (no GET/DELETE): the state comes with the publish state.
- T030: checked in `npm start` (isolated home) against the served fake: host choice, token steps, a wrong token refused, the token kept owner-only, forgotten; a local site answers "move first". A full publish over HTTP against the served fake ran from a script (34 files, then 0 on the second publish). The wizard's done-step choice needs a Drive or GitHub site, not checked in the browser.
- Not checked against real Cloudflare (needs the owner's account and go-ahead), including the BLAKE3 key rule.

## Dependencies

Setup -> Foundational -> US1 -> US2 -> US3 -> Polish. US3's list change (T027) can go beside US2.

## Implementation strategy

MVP is US1 (Cloudflare as a host for a new publish). US2 adds switching, US3 the display and forgetting. Each phase merges after the local gate.
