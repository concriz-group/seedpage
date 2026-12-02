# Research: Manual Publishing from a Browser Toolbar

## R1. Extension shape

**Decision**: a Manifest V3 extension in `extension/`, with no build tool and no dependency.
- Content scripts on `docs.google.com/document/*` and `/spreadsheets/*` draw the toolbar in a
  shadow root, so Docs styles do not leak in.
- Site pages get the same script through `chrome.scripting.registerContentScripts`, after
  the editor grants the optional host permission for that site's origins.
- A service worker owns sign-in and every call to the build service; content scripts only
  send it messages.

**Alternatives**: a Docs add-on (rejected by the user: only inside Docs, needs Google
review); a bookmarklet (no sign-in, no site pages).

## R2. Sign-in and identity

**Decision**:
- **Extension side**: `chrome.identity.launchWebAuthFlow` against Google with
  `response_type=token`, `prompt=select_account`, scopes `openid email` plus
  `drive.metadata.readonly`.
  - Works in any Chromium browser and lets the editor pick or switch accounts (edge case).
  - The token lives in memory only (`chrome.storage.session` since 2026-10-11: a worker
    variable was lost whenever Chrome stopped the idle worker); it is sent as a bearer
    token to the build service.
- **Service side**:
  - checks the token at Google's token information endpoint: audience equals the
    extension's OAuth client, not expired, email verified;
  - caches the answer for its remaining lifetime.

**Alternatives**: `chrome.identity.getAuthToken` (Chrome only, profile account only); ID
tokens alone (identity without the Drive capability check of R3).

## R3. Authorization (FR-010)

**Decision**: the service calls `files.get(rootFolder, fields=capabilities)` once, with the
editor's token:
- the file is readable → Preview;
- `capabilities.canEdit` → Publish.

This is exactly Drive sharing, including inheritance and groups. The editor's token is used
for this one read only. The build itself reads Drive with the builder service account
(FR-016).

**Alternative**: list the folder's permissions with the service account. Rejected:
- it does not see group membership;
- permission listing needs more than viewer access.

**Cost**: `drive.metadata.readonly` is a restricted scope, so a public OAuth app needs
Google verification. Internal or testing-mode apps (up to 100 test users) do not. Recorded
in `docs/design/distribution.md`.

## R4. Which site and page a Drive file is (FR-002)

**Decision**: the extension sends the file ID from the Docs URL to `GET /v1/resolve`.
- The service answers from the site map that the existing `discover` builds with the builder
  account (about 8 folder listings), cached for 60 s per site.
- The site map gives kind (page, fragment, template, layout, config) and path, with the same
  rules as the build.
- A file outside every configured site answers 404, and the toolbar stays hidden.
- On site pages, the reverse lookup is `GET /v1/resolve?site=&path=`.

The extension holds no site list. It reads the site origins from `GET /v1/sites` to know
where to register the page script.

## R5. Running builds (FR-008, FR-011, FR-012)

**Decision**: `src/build-service.js` (pure orchestration, injected ports) behind
`src/serve.js` (a `node:http` entrypoint).
- **Targets**: each site in the multi-site file gets `targets: { preview: {...}, live: {...} }`.
  Each target is a git branch of the site repository (GitHub Pages or Cloudflare Pages, both
  deploy from a branch); `preview` builds in draft mode (`noindex`).
- **One run**:
  1. shallow-fetch the target branch into a fresh work directory;
  2. read `build-state.json` from it (incremental);
  3. build;
  4. write;
  5. commit and push with the existing git publisher.

  A failure before the push leaves the branch untouched (FR-012).
- **Concurrency**: one queue per `site/target`.
  - A request equal to the running one joins it and gets the same result.
  - Any other request waits for one follow-up run, which serves all requests that arrived
    meanwhile.
  - The service runs as a single instance (max instances 1), so the in-memory queue holds.
    Across instances, the git push would reject a stale branch and the run retries once.
- **Polling and push** (FR-013) call `buildService.request(site, kind, requester)` with a
  system requester. `watch` can switch to it later without a second path.

## R6. Long runs and reloads

`POST /v1/builds` answers at once with a build ID. The toolbar polls `GET /v1/builds/:id`
every 2 s, keeping the ID in `chrome.storage.session`, so a page reload resumes. Builds are
kept in memory for one hour, and the history keeps them afterwards.

## R7. History (FR-014)

**Decision**: a `history` port with two adapters:
- `history-fs`: JSON lines, for local runs and tests;
- `history-gcs`: one object per entry in a bucket, through the existing `googleapis`
  storage client. No new dependency.

Entries carry no tokens. `GET /v1/sites/:site/history` returns the latest 50, for people who
can edit the site. Retention: a 90-day bucket lifecycle rule.

## R8. Deploy credential

Pushing to the site repository needs a credential; it is the only secret.
- **GitHub**: a fine-grained token limited to the site repositories, with contents
  read/write, kept in Secret Manager and mounted as an environment variable read by `config`.
- **Cloudflare Pages via git**: the same token.

Workload Identity Federation cannot push to GitHub, so the secret is recorded in
`docs/design/security.md` with rotation. It never reaches the extension (FR-015).

## R9. Origins (FR-017)

The service accepts CORS only from:
- `chrome-extension://<configured extension ID>`;
- the configured site origins.

Every other origin gets no CORS headers and is refused before authentication.

## R10. Texts (FR-006)

The extension shows texts from the `extension.*` and `editor.warning.*` keys of the
catalogs. `npm run build:extension` copies `src/i18n.js` and those keys into
`extension/generated/` as plain scripts. The extension and the build therefore share one
translator, and the catalog test keeps both languages complete. The service returns warning
codes and fields, never translated text.
