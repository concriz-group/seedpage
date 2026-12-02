# Implementation Plan: Where a site lives

**Branch**: `057-site-storage` | **Date**: 2026-11-30 | **Spec**: [spec.md](spec.md)

## Summary

The wizard offers three places: this computer (a folder site with local Git history, no
remote), GitHub (private sources in one repository and published pages in a public one by
default, or one public repository as today), and Google Drive (as today). A local site can
move to GitHub (remote added, history pushed, same folder) or to Drive (the folder read back
as a starter package and written by the existing Drive writer, extended with policies,
resources, tags and asset folders). One rule, `placeOf`, says where each site lives for the
list, the wizard and publishing; publishing writes only to the pages repository and records
its target, so Cloudflare Pages can be added beside GitHub Pages. Details:
[research.md](research.md), [data-model.md](data-model.md),
[contracts/wizard-api.md](contracts/wizard-api.md).

## Technical Context

**Language/Version**: Node.js (CommonJS), plain JavaScript in `wizard/`
**Primary Dependencies**: none new (isomorphic-git already used by `git-repo.js`)
**Storage**: site folders in SeedPage home, `sites.json` registry, GitHub repositories, Drive
**Testing**: `node:test`; fake GitHub (as `github.test.js`), fake Drive, temporary folders; coverage gate 90
**Target Platform**: SeedPage on the person's computer (`npm start`)
**Project Type**: CMS service with a browser wizard
**Performance Goals**: local site created and open in under 1 minute (SC-001)
**Constraints**: least-privilege GitHub scopes (`repo` only for private sources); old registry entries read unchanged; every text in every locale
**Scale/Scope**: one person's sites; Drive move bounded by Drive's write limits (as starters today)

## Constitution Check

| Principle | How the plan meets it |
|---|---|
| I. Single responsibility, ports and adapters | `placeOf` pure in `site-registry.js`; `folderPackage` pure in `files-site.js`; new `site-move.js` orchestrates moves with injected github, git, drive writer, trash; GitHub and Google stay behind their adapters |
| II. One source of truth | `placeOf` replaces the two storage rules in `hub-routes.js` and `wizard-actions.js`; `folderPackage` is the one inverse of `starterFolder`; names suggestion reuses `freeName` |
| III. Simplicity | no GitHub App, no new storage kind (local is a folder site without a remote); failed attempts reuse repositories instead of a cleanup flow |
| IV. Test-first | each story starts from failing tests against fakes; the Drive move is checked by comparing builds for every starter |
| V. English code, multi-locale product | new `wizard.*`, `hub.*` and progress/error texts in en, pt-BR, es |
| VI. Security by default | `public_repo` stays the default scope; `repo` asked only for private sources, with the reason shown; sources never written to the public repository (tested) |
| VII. Environment isolation | unchanged: each site its own folder, repositories and Drive root |
| VIII. Drive owns content | the move to Drive makes Drive the source of truth for that site; the local copy goes to the trash, not kept in step |

No violations.

## Project Structure

### Documentation (this feature)

```text
specs/057-site-storage/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/wizard-api.md
└── tasks.md        (next: /speckit-tasks)
```

### Source Code

```text
src/
├── site-registry.js     # placeOf(entry); sources/pages/online fields
├── git-site.js          # createLocalSite; createGitSite with visibility and two repositories
├── git-repo.js          # setRemote(url)
├── github.js            # createRepo({ private, init }); isEmpty(owner, repo)
├── github-device.js     # scope per call; saved token remembers its scope
├── online-setup.js      # publish to placeOf(site).pages; record online.target
├── put-online.js        # pages repository given, not derived from the sources
├── files-site.js        # folderPackage(files): a folder site as a starter package
├── drive-writer.js      # policies, resources, tags Sheets; asset subfolders
├── site-move.js         # NEW: moveToGitHub, moveToDrive (checks, order, trash, registry)
├── wizard-actions.js    # create(local|git|drive), names, move; publish answers move_first
├── wizard-routes.js     # new job types and error codes
└── hub-routes.js        # list rows from placeOf
wizard/                  # place step: three choices, GitHub visibility and names, explanation
author/ or hub list      # "Move to GitHub" / "Move to Google Drive" on local sites
locales/*.json           # texts
docs/design/storage.md   # the three places and the two-repository rule
```

## Phases

1. **One rule**: `placeOf` with tests over old and new entries; list and wizard read it.
2. **Local sites** (US1): wizard choice, `createLocalSite`, list row; publish answers `move_first`.
3. **GitHub private sources** (US2): scopes, `createRepo` options, names job, creation order and
   retry, publish to the pages repository; wizard explanation.
4. **Move to GitHub** (US3): `setRemote`, empty repository, push history, same root.
5. **Move to Drive** (US4): `folderPackage`, Drive writer extensions, build comparison for every
   starter, trash and registry switch.
6. **List** (US5) and docs: places and links in the list; `storage.md`, README module table.

## Complexity Tracking

None: no constitution violations.
