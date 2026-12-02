# Tasks: SEO essentials

**Input**: `specs/066-seo-essentials/` (spec, plan, research, data-model, contracts, quickstart)

TDD is required by the constitution: every implementation task starts from the failing
test named before it. Commits are atomic and each passes `npm run test:coverage`.

## Phase 1: Setup

No setup: no new dependency, no new folder.

## Phase 2: Foundational

- [x] T001 Extract `breadcrumbTrail(path, view, summaries, language)` from `resolveBreadcrumb` in src/resolve-components.js (the component keeps its output; existing breadcrumb tests stay green), with a direct test in src/resolve-components.test.js

## Phase 3: User Story 1, link rules (P1)

**Goal**: outgoing links carry `nofollow` / `sponsored` by site rules on every storage.
**Independent test**: build a site with both rules and read its links.

- [x] T002 [US1] Tests for `nofollow_links` (`external` or domains) and `sponsored_links` (domains) in src/site-settings.test.js: parsed values, defaults empty, "Domain entries are lower-cased; a leading `www.`, a scheme, a path and a trailing dot are dropped", `invalid_link_rule` for a non-domain, `validSetting` accepts/refuses
- [x] T003 [US1] Implement the two keys in src/site-settings.js
- [x] T004 [P] [US1] Tests for src/link-rules.test.js: `relFor` (external, listed domain and subdomain, both relations, own host, relative, `mailto:`, `tel:`, `#x`), `sponsored_internal_domain`, and `addRelations(html, rules)` adding `rel` only to matching `<a … href>` tags and leaving the rest byte for byte
- [x] T005 [US1] Implement src/link-rules.js
- [x] T006 [US1] Pipeline test in src/pipeline.test.js: a site with rules publishes matching links with `rel`, internal ones without; a site without rules is unchanged
- [x] T007 [US1] Wire the pass into src/pipeline.js after `renderPage` (not in the author interface's annotated pages), site warnings for bad rules
- [x] T008 [US1] A "Search engines" group in author/settings.js with `generator`, `nofollow_links`, `sponsored_links`; labels and hints in locales/en.json, locales/pt-BR.json, locales/es.json; `editor.warning.invalid_link_rule` and `editor.warning.sponsored_internal_domain`

## Phase 4: User Story 2, robots.txt (P2)

**Goal**: crawlers find the sitemap from `/robots.txt`.
**Independent test**: build with a domain, without one, and as a preview.

- [x] T009 [P] [US2] Test `robotsTxt(address)` in src/site-files.test.js (allow all, absolute sitemap)
- [x] T010 [US2] Implement `robotsTxt` in src/site-files.js
- [x] T011 [US2] Change the pipeline test "no robots.txt" in src/pipeline.test.js: a full build of a site at its domain's root writes it; without a domain, under a base path, or with `noindex` none; preview test keeps the closed file (src/preview-stamp.test.js)
- [x] T012 [US2] Write `/robots.txt` in src/pipeline.js beside the sitemap
- [x] T013 [US2] Record the reversal in docs/design/core-model.md and docs/design/delivery.md

## Phase 5: User Story 3, structured data (P3)

**Goal**: each page's head describes what it is.
**Independent test**: read the JSON-LD of the home, a dated page and a nested page.

- [x] T014 [P] [US3] Tests in src/structured-data.test.js: WebSite + Organization on a home page (logo when given), Article with a date, BreadcrumbList from a trail, nothing with a URL when there is no address, escaping of `</script>`, `&`, U+2028
- [x] T015 [US3] Implement src/structured-data.js (`pageStructuredData(facts)`, `jsonLdTag(objects)`)
- [x] T016 [US3] Pipeline test in src/pipeline.test.js: the demo's home page, a dated page and a nested page carry the expected types; summary dependencies make a nested page rebuild when a parent title changes
- [x] T017 [US3] Wire into src/pipeline.js: facts from settings, address, page date, share image, published logo, `breadcrumbTrail`; the tag appended to the head

## Phase 6: User Story 4, warnings (P3)

**Goal**: editors see images without description and links to missing addresses.
**Independent test**: one seeded fault of each gives exactly one warning.

- [x] T018 [P] [US4] Tests in src/seo-checks.test.js: `missingAlt(images)` (empty, file name, fine) and `brokenInternalLinks(links, known)` (missing page, existing page, asset, anchor, query, other host, own origin)
- [x] T019 [US4] Implement both in src/seo-checks.js
- [x] T020 [US4] Pipeline test and wiring in src/pipeline.js (page warnings), and the author interface's page warnings (src/author-read.js) for `missing_alt`
- [x] T021 [US4] `editor.warning.missing_alt` and `editor.warning.broken_internal_link` in every locale

## Phase 7: Polish

- [x] T022 docs/design/metadata.md: link rules, structured data, robots; README module table (`link-rules`, `structured-data`)
- [x] T023 `npm run test:coverage`, `npm run lighthouse` (all starters 100), the seedpage.uk site built locally at 100, and the JSON-LD checked by eye on its home page

## Dependencies

- T001 before T017. US1, US2, US3, US4 are otherwise independent; order follows priority.
- Within a story, each test task precedes its implementation.

## Parallel opportunities

- T004, T009, T014, T018 are new test files and can be written side by side.

## Implementation strategy

MVP is US1 (link rules); each later story is shipped in its own commits once green.
