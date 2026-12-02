# Tasks: Own domain on GitHub Pages

TDD: each implementation task follows its failing test. Commits are atomic and pass
`npm run test:coverage`.

## Phase 1: Foundational

- [x] T001 [P] Tests in src/own-domain.test.js: `ownDomainOf` (bare host, https, trailing slash, `www.`, github.io, pages.dev, empty, a path -> `own_domain_path`), `dnsRecords` (apex: 4 A + www CNAME; subdomain: one CNAME)
- [x] T002 Implement src/own-domain.js
- [x] T003 [P] Test and implement `setPagesDomain({ owner, repo, domain })` in src/github.js (cname set or null; https enforcement asked, its refusal ignored)
- [x] T004 [P] Test and implement `getSetting(root, key)` in src/google-setup.js and `folderAddress(dir)` in src/git-site.js

## Phase 2: User Story 1 and 2 (P1, P2)

- [x] T005 [US1] Tests in src/put-online.test.js: an own domain is kept, `CNAME` published, Pages domain set, DNS step said, url on the domain; no own domain: github.io address, domain cleared, no CNAME; a path stops before anything is sent
- [x] T006 [US1] Implement in src/put-online.js (`currentAddress` in)
- [x] T007 [US1] Tests and wiring in src/online-setup.js: the address read from Drive or the folder and handed to putOnline
- [x] T008 [US1] Locale texts: `ownDomain`, `dnsApex`, `dnsSub` steps (author and wizard), `own_domain_path` and GitHub domain refusal errors, settings domain hint

## Phase 3: User Story 3 (P3)

- [x] T009 [US3] Publish seedpage.uk for real at its github.io address, then a sync of its sources; record the result in docs/next-session.md

## Phase 4: Polish

- [x] T010 docs/design/website.md and delivery.md: own domain done; README publish section
- [x] T011 `npm run test:coverage`
