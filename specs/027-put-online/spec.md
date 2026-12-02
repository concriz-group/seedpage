# Feature Specification: Put it online (GitHub Pages)

**Feature Branch**: `put-online` | **Created**: 2026-10-13 | **Status**: In progress

**Input** (owner, 2026-10-13): after the desktop application, "Put it online"
(`docs/design/basic-edition.md` §2, step 6). GitHub first; Cloudflare later.

## User Stories

1. **Put it online (P1).** From the wizard (after creating a site, or from "Your sites"),
   "Put it online" signs the person in to GitHub with a code (device flow: no password,
   no token), creates a public repository named after the site, writes the site's
   address in site.config, builds the site from Drive with it, sends the files and turns
   GitHub Pages on, then shows the address once GitHub has published it.
2. **Publish again (P1).** The same button publishes the site again to the same
   repository, sending only the files that changed.

## Requirements

- **FR-001**: No git on the computer: the files go through the GitHub API (one commit per
  publish; files the site no longer has are deleted).
- **FR-002**: The repository name is the site's name as a slug, numbered when taken; an
  existing repository is never reused unless the CMS published to it before.
- **FR-003**: The GitHub token stays on the computer (`~/.cms/github.json`, owner-only);
  a token GitHub refuses is dropped and the next attempt signs in again. Scope:
  `public_repo`.
- **FR-004**: The OAuth App's client id comes from `CMS_GITHUB_CLIENT_ID`; the desktop
  build bundles it.
