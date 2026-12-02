---
description: "Task list for fast previews and publishing by promotion"
---

# Tasks: Fast Preview and Publish by Promotion

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md),
[contracts/service.md](contracts/service.md)

**Tests**: mandatory (constitution IV). Failing tests first; each task ends green with
`npm run test:coverage` and one atomic commit.

## Phase 1: User Story 4 - parallel Drive reads (P2, but first: everything else gets faster)

- [X] T001 [US4] src/map-limit.js `mapLimit(items, limit, fn)`: ordered results, at most
  `limit` in flight, the first rejection rejects. Tests.
- [X] T002 [US4] src/discover.js lists area folders and walks subfolders with `mapLimit`
  (6); the site map gains `folderIds` (every folder of the site). The result is identical
  in order and content (existing tests). Test with a FakeDrive that counts concurrent
  calls.
- [X] T003 [US4] src/pipeline.js: `loadTree` caches promises; the Docs of planned pages,
  templates and fragments are prefetched with `mapLimit(6)` before the page loop, and
  summaries load in parallel. The output is unchanged (golden tests).
- [X] T004 [US4] src/drive-client.js: the Google adapter retries rate-limit answers (403
  `rateLimitExceeded`/`userRateLimitExceeded`, 429) with backoff 0.5/1/2/4 s and an
  injected sleep. Tests with a fake `googleapis` client. Measure Senda and record it in
  research.md.

## Phase 2: User Story 1 and 2 foundations

- [X] T005 [US1] src/preview-stamp.js `previewOf(files)`: noindex meta added once, robots
  closed, sitemap dropped, everything else identical. Tests.
- [X] T006 [US1] src/workspace-fs.js `createWorkspace({ dir })` → `forSite(name)` with
  `readState`, `applyRelease({ files, removed, state, meta })` (writes release/ and
  preview/ atomically), `release()` → meta and file list, `readPreviewFile(rel)`, `key()`
  (created once, 32 hex chars). Tests in a temp dir.

## Phase 3: User Story 1 - publish promotes the release (P1) 🎯

- [X] T007 [US1] src/build-runner.js:
  - `preview(site, requests)` builds incrementally from the workspace state, with no git,
    and applies the release;
  - `publish(site, requests)` clones the live branch, replaces `docs/` with the release
    plus `.nojekyll`, and commits as the requester and pushes, building a preview first
    when there is no release.

  Results carry `release`. Tests with the fake git and FakeDrive, including "publish
  reads nothing from Drive".
- [X] T008 [US1] src/build-service.js and src/serve.js: one queue lane per site for both
  targets; the queue's `run` dispatches on the target; history entries carry `release`.
  Service settings in src/config.js (`CMS_WORKSPACE`, `CMS_PUBLIC_URL`,
  `CMS_WATCH_SECONDS`). Sites without `targets.preview` may preview. Tests.

## Phase 4: User Story 2 - preview served by the service (P1)

- [X] T009 [US2] src/preview-file.js `previewFile(path, basePath)` → relative file or
  `null`, rejecting `..`; content types by extension. Tests.
- [X] T010 [US2] src/serve.js: `/preview/<key>/…` sets the cookie and redirects; cookie
  requests are served from the workspace. src/site-resolver.js `pageUrls.preview` uses
  `CMS_PUBLIC_URL` and the key. Tests over a real socket.

## Phase 5: User Story 3 - the preview follows Drive (P2)

- [X] T011 [US3] src/drive-client.js `startChangeToken()` and `listChanges(token)`
  (Google adapter and FakeDrive with a change log). Tests.
- [X] T012 [US3] src/drive-watch.js `createDriveWatch({ drive, sitesOf, onChange, every,
  after, clock })`: poll, map changes to sites (byId or folderIds), debounce 3 s, call
  `onChange(site)`. src/serve.js starts it when `CMS_WATCH_SECONDS > 0`, with system
  requests (trigger `drive`). Tests with fake timers.

## Phase 6: Polish

- [X] T013 Toolbar shows the release time before Publish ("Publishes the preview built at
  {time}"), texts in every locale; extension 0.3.0.
- [X] T016 Toolbar sign-in (user feedback 2026-10-12):
  - an expired token is renewed silently (`launchWebAuthFlow` non-interactive);
  - only if that fails, the bar shows Sign in in place of its buttons;
  - signed out in a Doc, a small "Sign in to publish" button shows instead of nothing.
- [X] T017 Preview means "refresh and open": it builds when Drive changed and opens the
  preview page. The Open page button and the "Open the page" link go.
- [X] T018 The components panel closes after Copy and after signing in again, and it
  says to paste at the cursor, before the metadata table.
- [X] T014 Docs: README (service, preview, watcher, settings), docs/design/governance.md
  (build once, promote is now true), docs/design/delivery.md (preview served by the
  service), docs/next-session.md, CLAUDE.md.
- [ ] T015 Quickstart on Senda with the user (timings against SC-001…SC-005); record in
  docs/design/sample-site.md.

## Dependencies

- T001 → T002/T003.
- T005, T006 → T007 → T008 → T010; T009 → T010.
- T011 → T012 (needs T008).
- T013, T016–T018 after T010; T014–T015 last.
