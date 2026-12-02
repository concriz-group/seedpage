# Implementation Plan: SEO essentials

**Branch**: `066-seo-essentials` (straight to `main`) | **Date**: 2026-12-02 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/066-seo-essentials/spec.md`

## Summary

Four independent slices, each a small pure module wired into the build:

1. **Link rules** (`link-rules`): two site settings, `nofollow_links` and `sponsored_links`,
   parsed once; the rendered page HTML gets `rel` on every matching `<a href>`. One pass over
   the final HTML covers every component and every storage, since all of them end in the
   same markup.
2. **robots.txt** (`site-files`): on a full live build of a site at the root of its own
   domain, a `robots.txt` that allows everything and names the sitemap. Previews already
   replace it with the closed one (`preview-stamp`).
3. **Structured data** (`structured-data`): JSON-LD objects from what the build already
   knows (settings, address, title, date, share image, logo, breadcrumb trail), written into
   the head as one `<script type="application/ld+json">`, escaped so content cannot end it.
   The breadcrumb trail is extracted from `resolveBreadcrumb` so the component and the
   structured data share one rule.
4. **Warnings** (`seo-checks`): `missing_alt` from the images a page Doc holds (empty
   description, or a file name), and `broken_internal_link` from the page's links to
   site addresses no page or published file has.

## Technical Context

**Language/Version**: Node.js ≥ 20, CommonJS

**Primary Dependencies**: none new

**Storage**: Drive, folder or Git through the existing store; two new keys in `conf/site`

**Testing**: `node:test` + `node:assert`, offline, coverage ≥ 90 (`npm run test:coverage`);
`npm run lighthouse` for the starters and a local run for seedpage.uk

**Target Platform**: static output on GitHub Pages and Cloudflare Pages

**Project Type**: static site builder (pure core, injected adapters)

**Performance Goals**: no measurable change in build time; the HTML pass is linear in page
size

**Constraints**: CSP `script-src 'self'` stays; Lighthouse 100 in every category; output of
a site without the new settings changes only by the JSON-LD block and `robots.txt`

**Scale/Scope**: about 5 modules touched, 2 new; 6 locale keys per language

## Constitution Check

| Principle | Check |
|---|---|
| I. SRP, ports and adapters | New modules are pure: `link-rules` (rules → rel), `structured-data` (facts → JSON-LD). The pipeline wires them; no I/O added. |
| II. One source of truth | Breadcrumb trail extracted and shared by the component and JSON-LD; anchor scanning lives in `link-rules` only; the domain-matching rule is one function. |
| III. Simplicity | Site-wide rules, no per-link option; no new dependency; JSON-LD only for the four types the spec names. |
| IV. Test-first | Each slice starts with failing tests (module tests, then pipeline tests); fake store only. |
| V. English, multi-locale | Setting labels, hints and the new warning texts in en, pt-BR, es. |
| VI. Security | Rel rules read untrusted settings: domains validated by pattern, output escaped; JSON-LD escapes `<`, `>`, `&`, U+2028/2029 so content cannot close the script; no executable inline script (data block, not blocked by CSP). |
| VII. Environments | Non-production stays unindexable: previews keep the closed `robots.txt`; live only on full builds without `noindex`. |
| VIII. Drive owns content | Settings stay in `conf/site`; the build only reads. |

Gate: pass. One recorded decision change (robots.txt, approved by the owner 2026-12-02),
documented in `docs/design/core-model.md` and `docs/design/delivery.md`.

## Project Structure

### Documentation (this feature)

```text
specs/066-seo-essentials/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/site-settings.md
└── tasks.md            (next step)
```

### Source Code (repository root)

```text
src/
├── link-rules.js             new: parse rules, rel for an address, add rel to page HTML
├── structured-data.js        new: JSON-LD objects and the escaped script tag
├── site-settings.js          nofollow_links, sponsored_links (parse, validate, warnings)
├── site-files.js             robotsTxt(address)
├── seo-checks.js             missingAlt(images), brokenInternalLinks(links, known)
├── resolve-components.js     breadcrumbTrail() extracted from resolveBreadcrumb
├── pipeline.js               wiring: rel pass, JSON-LD in head, robots.txt, warnings
author/settings.js            a "Search engines" group: generator, nofollow, sponsored
locales/{en,pt-BR,es}.json    labels, hints, warning texts
docs/design/                  metadata.md, core-model.md, delivery.md updated
```

**Structure Decision**: the existing single project; new rules get their own modules next
to `head.js` and `seo-checks.js`.

## Complexity Tracking

| Item | Why needed | Simpler alternative rejected because |
|---|---|---|
| Post-render HTML pass for `rel` | One place covers every component, fragment and storage | Adding `rel` in each component and in rich-text parsing would repeat the rule in many places (Principle II) |
