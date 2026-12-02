# Implementation Plan: Publish on Cloudflare Pages too

**Branch**: `058-cloudflare-pages` | **Date**: 2026-11-30 | **Spec**: [spec.md](spec.md)

## Summary

Each site is published on one host, GitHub Pages or Cloudflare Pages, both always offered as
the choice. A Cloudflare publish follows today's GitHub steps: the project made under a free
name the first time, its `pages.dev` address written as the site's `domain`, the site built
with it, the build sent through Direct Upload (only the files Cloudflare does not hold).
Cloudflare is reached with a pasted API token (Pages Edit), kept owner-only beside the GitHub
sign-in. A site can switch host; the switch counts only once the first publish on the new host
succeeded, and the old copy is left online with the person told where. The wizard's done step,
the author publish panel and the list of sites offer the choice and show the address with its
host. Details: [research.md](research.md), [data-model.md](data-model.md),
[contracts/publish-api.md](contracts/publish-api.md).

## Technical Context

**Language/Version**: Node.js (CommonJS), plain JavaScript in `wizard/` and `author/`
**Primary Dependencies**: `@noble/hashes` 1.8.0 (BLAKE3 only, R3); `fetch` from Node for Cloudflare
**Storage**: `sites.json` registry (`host`, `cloudflare`), `cloudflare.json` owner-only secret
**Testing**: `node:test`; `fixtures/cloudflare-fake.js` (new) and the fake GitHub; coverage gate 90
**Target Platform**: SeedPage on the person's computer (`npm start`)
**Project Type**: CMS service with browser wizard and author interface
**Performance Goals**: republish after one page change online in under 1 minute (SC-002): only missing files uploaded
**Constraints**: least privilege (token with Pages Edit only); token never sent to the browser or logs; old registry entries read unchanged; every text in en, pt-BR, es
**Scale/Scope**: free plan limits (20,000 files, 25 MiB per file, 100 header rules)

## Constitution Check

| Principle | How the plan meets it |
|---|---|
| I. Single responsibility, ports and adapters | `cloudflare.js` is the only module speaking Cloudflare's API (fetch injected); `cloudflare-online.js` makes the project and sends a build; `online-setup.js` picks the host's publisher; `hostOf` pure in `site-registry.js`; limits pure |
| II. One source of truth | `HOSTS` and `hostOf` are the one rule for a site's host; `freeName` shared by repositories and projects; the token session follows `githubSession`'s pattern without copying GitHub's code |
| III. Simplicity | Direct Upload over four HTTP calls instead of Wrangler; no custom domains, no proxy; one host per site, so no fan-out or partial outcomes. New dependency justified below |
| IV. Test-first | every story starts from failing tests against the fakes; the fake serves a file only when its hash is right (mirrors R2) |
| V. English code, multi-locale product | new `wizard.*`, `author.publish.*`, `author.hub.*` texts in every locale |
| VI. Security by default | token owner-only, checked before kept, never returned; least-privilege permission spelled out in the steps; Cloudflare applies the `_headers` CSP SeedPage writes |
| VII. Environment isolation | unchanged; `SEEDPAGE_CLOUDFLARE_API` read only by `config` for the fake |
| VIII. Drive owns content | publishing still builds from the site's sources; nothing copied into a store |

No violations.

## Project Structure

### Documentation (this feature)

```text
specs/058-cloudflare-pages/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/publish-api.md
└── tasks.md        (next: /speckit-tasks)
```

### Source Code

```text
src/
├── cloudflare.js          # NEW adapter: verify, accounts, project, createProject, deploy (Direct Upload, BLAKE3)
├── cloudflare-online.js   # NEW: project under a free name, limits checked, deploy -> { project, url }
├── cloudflare-session.js  # NEW: the kept token (connect, state, forget; 401/403 empties it)
├── online-setup.js        # createOnline(site, say, host): GitHub or Cloudflare publisher; switch with rollback of domain
├── site-registry.js       # HOSTS, hostOf(entry)
├── wizard-actions.js      # online(root, say, { host }), cloudflare.*
├── wizard-routes.js       # online host, /api/cloudflare
├── wizard-server.js       # wiring: cloudflare file and adapter
├── publish-routes.js      # host in GET/POST, cloudflare token
├── hub-routes.js          # host in each row
├── google-clients.js      # files.cloudflare
└── config.js              # SEEDPAGE_CLOUDFLARE_API
fixtures/cloudflare-fake.js  # NEW: in-memory Cloudflare (and --serve for npm start checks)
wizard/                    # done step: host choice, token steps and paste field
author/publish.js, sites.js  # panel: host choice, switch, token steps, forget; list: address with host
locales/*.json
docs/design/delivery.md    # Cloudflare Pages target as built; one host per site
README.md                  # module table
```

## Phases

1. **Foundation**: `hostOf`, `HOSTS`, `cloudflare.js` with the fake, BLAKE3 hash, limits.
2. **US1 Cloudflare publish**: token session and connect, `cloudflare-online.js`, host choice in
   `online-setup.js`, wizard and panel token steps.
3. **US2 Choose and switch**: host choice in the wizard and panel, switch with rollback when the
   new host fails, the old copy reported.
4. **US3 Showing and forgetting**: address with host in the list and the panel, forget the token.
5. **Polish**: delivery.md, README, quickstart run in `npm start` against the served fake.

## Complexity Tracking

| Addition | Why needed | Simpler alternative rejected because |
|---|---|---|
| `@noble/hashes` dependency | Cloudflare keys files by BLAKE3, which Node's crypto lacks (R3) | own BLAKE3: ~200 lines of cryptography to keep correct; Wrangler: a large CLI for four calls |
