# Implementation Plan: Own domain on GitHub Pages

**Branch**: `067-own-domain` (straight to `main`) | **Date**: 2026-12-02 | **Spec**: [spec.md](spec.md)

## Summary

`put-online` learns the site's current address before writing one. A pure `own-domain`
module decides whether it is an own domain (host not `github.io`/`pages.dev`, root path)
and lists the DNS records for it. With one, the address is kept, a `CNAME` file joins the
published files and the GitHub adapter sets the Pages domain (and asks for HTTPS); without
one, the github.io address is written as today and the Pages domain is cleared. The DNS
records end the publish as a progress step, which every interface already shows.

## Technical Context

**Language/Version**: Node.js ≥ 20, CommonJS
**Primary Dependencies**: none new
**Storage**: the `domain` key of `conf/site` (Drive Sheet or `conf/site.json`)
**Testing**: `node:test`, fake GitHub and fake Drive, coverage ≥ 90
**Target Platform**: GitHub Pages behind any DNS provider
**Project Type**: static site builder, local service
**Constraints**: no change for sites without an own domain beyond one extra Pages call
**Scale/Scope**: 1 new module, 4 touched, about 6 locale keys per language

## Constitution Check

- Pure core, injected adapters: `own-domain` is pure; GitHub and Drive stay in adapters. ✅
- TDD and coverage: each change starts from its failing test. ✅
- Every user-facing text in en, pt-BR, es. ✅
- Security: no new credential; the GitHub token already allows Pages. ✅

## Project Structure

```text
src/own-domain.js (+ test)    ownDomainOf(address), dnsRecords(host, owner)
src/github.js (+ test)        setPagesDomain({ owner, repo, domain })
src/put-online.js (+ test)    currentAddress -> keep own domain, CNAME, Pages domain, DNS step
src/online-setup.js (+ test)  readAddress for Drive (google-setup getSetting) and folder sites
src/google-setup.js (+ test)  getSetting(root, key)
src/git-site.js (+ test)      folderAddress(dir)
author/publish.js, wizard     nothing new: steps already render `say` codes
locales/*.json                steps and error texts, settings hint
```

## Complexity Tracking

None.
