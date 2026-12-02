# Research: Fast Preview and Publish by Promotion

## R1. One build, two outputs

**Decision**: the service builds only the **release** (no `noindex`). The **preview** is the
release passed through a pure stamp, `previewOf(files)`:
- `<meta name="robots" content="noindex">` is added to every HTML page that lacks it;
- `robots.txt` becomes `Disallow: /`;
- `sitemap.xml` is dropped.

The difference is therefore guaranteed by construction (FR-001). The CLI `--draft` and
`noindex` build option stay as they are.

**Rejected**: building twice from a memoized Drive. Two renders could still drift.

## R2. Where previews and releases live

**Decision**: a workspace adapter (`workspace-fs.js`) keeps, per site, under
`CMS_WORKSPACE` (default `~/.cms-workspace`):
- `state.json`, the incremental build state;
- `release/`, the full live file set of the latest release;
- `preview/`, the same set stamped;
- `release.json`: `{ id, builtAt, requester, pages }`;
- `key`, the per-site preview key (128 random bits, hex), created once.

An incremental build returns only changed files plus removed paths; the workspace applies
them to `release/` and `preview/`. A new release is written to a temporary directory and
renamed, so readers never see half a release.

**Rejected**: keeping the state in the git branch (`.cms/`, feature 007). The service no
longer needs a clone to build; the live branch keeps only `docs/`. The old `.cms/` state on
existing branches is left alone, and the CLI still writes its own state.

## R3. Publish = push the release

**Decision**: Publish clones the live branch (shallow), replaces `docs/` with `release/`
plus `.nojekyll`, commits as the publisher and pushes. It reads nothing from Drive. With no
release, it runs a preview build first, in the same queue lane, and publishes that.
History records `release` (`id`, `builtAt`, `requester`) next to the publisher.

One queue lane per site (key `site`), shared by previews and publishes, so a publish
always sends a complete release and never a half-written one.

## R4. Serving the preview

**Problem**: pages use site paths with the base path (`/senda-site/...`). A prefix such as
`/preview/<key>/` would break every link.

**Decision**: a cookie selects the preview.
- `GET /preview/<key>/<path>` sets `seedpage_preview=<key>` (HttpOnly, SameSite=Lax,
  Path=/) and redirects to `<basePath><path>`.
- Any other `GET` outside `/v1/` with that cookie is served from that site's `preview/`,
  under the site's base path.
- A pure `previewFile(path, basePath)` maps a request path to a file (`/x/` →
  `x/index.html`) and rejects `..`.
- Content types come from a small extension table.

The toolbar's preview page URL becomes `<public service URL>/preview/<key><page path>`, with
`CMS_PUBLIC_URL` defaulting to `http://localhost:<port>`.

**Rejected**:
- Subdomains per key (`<key>.localhost`): they work in Chrome locally, but need wildcard
  DNS and TLS in the cloud.
- Rewriting links: it contradicts "the preview is the release".

## R5. Watching Drive

**Decision**: `drive-watch.js`, a pure orchestrator with injected timers:
- on start, `drive.startChangeToken()`;
- every 10 s, `drive.listChanges(token)` → `{ changes: [{ fileId, parents }], next }`;
- a change belongs to a site when its file is in the site map's `byId` or its parent is
  one of the site's folders (`siteMap.folderIds`, new);
- bursts are grouped: a site is rebuilt 3 s after its last change;
- the rebuild goes through the queue as a system request with trigger `drive`.

The Google adapter uses `changes.getStartPageToken` and `changes.list` (fields
`changes(fileId,file(parents)),newStartPageToken,nextPageToken`). FakeDrive mirrors them
with a change log that tests append to.

**Rejected**: Drive push notifications (`changes.watch`). They need a public HTTPS webhook,
which local development has not.

## R6. Parallel Drive reads

- `map-limit.js`: `mapLimit(items, limit, fn)` (pure, ordered results).
- `discover` lists the area folders and walks subfolders with `mapLimit(…, 6)`.
- The pipeline prefetches the Docs it will need (planned pages, templates, fragments,
  summaries) through `loadTree`, whose cache keeps promises, so concurrent loads of one
  Doc share one request.
- The Google adapter retries 403 `rateLimitExceeded`/`userRateLimitExceeded` and 429 with
  exponential backoff (0.5, 1, 2, 4 s), with the sleep injected.

## Measured after T001–T004 (Senda, 2026-10-12, without images, auth warm)

| Step | Before | After |
|---|---|---|
| Full build | 21 s | 4.8 s |
| Build with no change | 4.2 s | 1.8 s |
| Discovery | 4.4 s | about 1.5 s (4 levels of folders, each one round trip) |
