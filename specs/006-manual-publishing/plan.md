# Implementation Plan: Manual Publishing from a Browser Toolbar

**Branch**: `006-manual-publishing` | **Date**: 2026-10-10 | **Spec**: [spec.md](spec.md)

## Summary

Builds start only when an editor presses a button in a browser toolbar.
- **Extension**: a Manifest V3 extension (no dependency) draws the toolbar on the site's Docs
  and Sheets and on its pages. It signs the editor in with Google and talks to one build
  service.
- **Build service**:
  - checks the editor's Drive capability on the site folder (read = Preview,
    edit = Publish);
  - resolves files to pages through the existing `discover`;
  - queues one run per site and target;
  - runs the existing incremental build into the target branch and pushes it;
  - records every request in a history store.

Decisions: [research.md](research.md); API: [contracts/http-api.md](contracts/http-api.md).

## Technical Context

- **Runtime**: Node ≥ 20 for the service (`node:http`, no new dependency; `googleapis` for
  Drive and storage).
- **Extension**: plain browser scripts with no bundler.
- **Testing**: `node:test`; HTTP handler tested in process with injected ports (auth, drive,
  runner, history, clock). Extension logic split into pure modules tested in Node, the
  toolbar on the fake DOM.
- **Deploy**: Cloud Run with max instances 1, as the builder service account. The deploy
  token comes from Secret Manager. Deploying is a manual, confirmed step.
- **Constraints**:
  - no secrets in the extension;
  - least-privilege scopes;
  - tokens never logged;
  - a failed run never moves a target branch.

## Constitution Check

| Principle | Status |
|---|---|
| I. Single responsibility, ports and adapters: `build-service` pure orchestration; `auth-google`, `history-*`, `git-target` adapters; `serve` the only HTTP edge | PASS |
| II. One source of truth: the same `discover` for resolution and build; one translator shared with the extension | PASS |
| III. Simplicity: no framework, no queue service; single instance with in-memory queue | PASS (limit documented) |
| IV. Test-first | PASS |
| V. Multi-locale: toolbar texts and warnings from catalogs; service returns codes | PASS |
| VI. Security: token verified for audience, capability from Drive, builder account for reads, one scoped deploy secret in Secret Manager, CORS allow-list, no token logging | PASS (deploy secret justified in R8) |
| VII. Environments: service config through `config`; extension service URL in options | PASS |
| VIII. Drive owns content: permissions follow Drive sharing | PASS |

## Structure

```text
src/build-service.js     # requests, capability, queue per site/target, results (pure)
src/build-queue.js       # join-or-follow-up queue
src/build-runner.js      # fetch target branch, build, write, push (git + pipeline)
src/site-resolver.js     # fileId/path -> resolution, cached discover
src/auth-google.js       # token check (adapter)
src/history-fs.js, src/history-gcs.js
src/http-api.js          # routes, CORS, JSON (pure handler)
src/serve.js             # node:http entrypoint
extension/manifest.json, background.js, toolbar.js, toolbar-model.js, options.html/js
scripts/build-extension.js  # copies i18n + catalog keys into extension/generated/
```

## Delivery order

1. Sites file `targets` and `origins` (config validation); `site-resolver`.
2. `build-queue` and `build-service` with fake ports; `history-fs`.
3. `auth-google` (token info check, cache) and capability check.
4. `http-api` routes, CORS and errors; `serve`.
5. `build-runner` (git target, incremental state, failure keeps branch).
6. Extension: model (states, texts), toolbar on fake DOM, background (sign-in, messages),
   options, `build:extension`.
7. `history-gcs`; real run against Senda with two scratch branches; Chrome check.
8. Docs: README, security (deploy secret, scopes), distribution (OAuth verification),
   governance (history as audit seed).
