# Implementation Plan: Previews at the Root of Their Own Address

**Branch**: `011-preview-host` | **Date**: 2026-10-12 | **Spec**: [spec.md](spec.md)

## Approach

- **Pipeline**: `build({ applyBasePath })`, default `true` for the CLI. The service builds
  with `false`, so the release holds site paths; `basePath` stays in the release meta.
- **Publish**: after copying the release to `docs/`, the runner rewrites its text files
  (HTML, `search-index.json`, `_redirects`) with `withBasePath(files, basePath)`. The
  workspace lists them (`releaseTextFiles()`).
- **Preview routes**: host-based. A request whose `Host` matches the preview address of a
  site is a preview request.
  - `/.cms/enter` checks the key, sets `seedpage_preview=<key>` (HttpOnly, SameSite=Lax) and
    redirects to `to`.
  - Every other path is served from the site's preview at its root, when the cookie
    holds that site's key.
  - Other hosts go to the API.
- **Settings**: `CMS_PREVIEW_URL` (template with `{site}`). The old `/preview/<key>/`
  route and the base path in preview serving are removed.
- **Toolbar**: the "Sign in to the CMS" text.

## Constitution Check

| Principle | Status |
|---|---|
| II. One rule: the base path rewrite stays `withBasePath`, now also applied at publish | PASS |
| VI. Security: previews on their own origin; HttpOnly cookie per origin; key checked | PASS (stronger than 010) |
| VIII. Build once, promote: the release differs from live only by the deterministic base path rewrite | PASS |

## Tasks

- [X] T001 `build({ applyBasePath: false })` returns site paths and `basePath`; the runner
  builds that way. A test checks that the published files equal a CLI build with the base
  path (SC-002).
- [X] T002 workspace `releaseTextFiles()`; the runner rewrites the copied release with the
  live base path when publishing. Tests.
- [X] T003 `preview-routes` by host with `/.cms/enter`; `previewUrlOf` uses
  `CMS_PREVIEW_URL`; settings; old route removed. Tests, including a socket test with a
  `Host` header.
- [X] T004 "Sign in to the CMS" text; extension 0.3.1.
- [X] T005 Docs: README settings, delivery, next-session; quickstart on Senda.
