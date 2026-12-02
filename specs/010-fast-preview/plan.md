# Implementation Plan: Fast Preview and Publish by Promotion

**Branch**: `010-fast-preview` | **Date**: 2026-10-12 | **Spec**: [spec.md](spec.md)

## Summary

- **Builds**: parallel Drive reads with bounded concurrency and retries.
- **Release and preview**: one build produces the release. The preview is that release
  stamped by a pure function. Both are kept in a per-site workspace on disk.
- **Publish**: pushes the release to the live branch without reading Drive.
- **Preview**: served by the service, selected by an unguessable per-site key through a
  cookie. It is rebuilt by itself when Drive reports a change to the site.

Decisions: [research.md](research.md); contracts: [contracts/service.md](contracts/service.md).

## Technical Context

Node ≥ 20, CommonJS, no new dependency, `node:test`. The same single-instance service.

## Constitution Check

| Principle | Status |
|---|---|
| I. Single responsibility: `preview-stamp`, `preview-file`, `map-limit` and `drive-watch` are pure; `workspace-fs` is the only disk writer; the runner only orchestrates | PASS |
| II. One source of truth: the preview is derived from the release, never built apart | PASS |
| III. Simplicity: polling instead of webhooks; a cookie instead of subdomains | PASS |
| IV. Test-first, with FakeDrive mirroring the change list | PASS |
| V. Multi-locale: new toolbar and history texts in every catalog | PASS |
| VI. Security: unguessable key, HttpOnly cookie, `noindex`; no path traversal; the builder stays read-only | PASS |
| VIII. Build once, promote: Publish no longer reads Drive | PASS (fixes a deviation) |

## Structure

```text
src/map-limit.js                 # mapLimit (pure)
src/discover.js, src/pipeline.js # parallel listing and Doc prefetch; siteMap.folderIds
src/drive-client.js              # retries; startChangeToken/listChanges (+ FakeDrive)
src/preview-stamp.js             # previewOf(files) (pure)
src/workspace-fs.js              # per-site state, release/, preview/, key (adapter)
src/build-runner.js              # preview = build + workspace; publish = push release
src/build-service.js             # one lane per site; publish without rights to rebuild
src/preview-file.js              # request path -> file (pure)
src/http-api.js, src/serve.js    # /preview/<key>/ and cookie-served files
src/drive-watch.js               # change polling and debounce (pure, timers injected)
src/site-resolver.js             # preview page URL with the key
src/config.js                    # CMS_WORKSPACE, CMS_PUBLIC_URL, CMS_WATCH_SECONDS
extension/                       # the preview link and the release shown before Publish
```

## Delivery order

1. `mapLimit`, parallel discovery and Doc prefetch, adapter retries (US4; measured).
2. `previewOf` and the workspace (US1 and US2 foundations).
3. Runner: the preview builds into the workspace with no git; publish pushes the release.
   The service runs both on one lane per site; history records the release (US1).
4. Preview serving with key and cookie; the resolver's preview URL (US2).
5. Drive change polling and the watcher (US3).
6. Toolbar texts and release info; docs; quickstart on Senda.

## Complexity Tracking

None.
