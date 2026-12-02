# Implementation Plan: Lighthouse 100 for every published site

**Branch**: `049-lighthouse-100` | **Spec**: [spec.md](spec.md)

## Approach

Measure first, then fix by what the measurement shows. The check comes first (it is also
the CI gate), then one fix per cause, each one re-measured.

- **The check** (`npm run lighthouse`): builds the starter gallery (the nine starters) into a
  temporary folder, serves it with gzip like a static host, picks per starter and language
  the home page and one inner page from its `sitemap.xml`, runs a pinned Lighthouse CLI
  (12.8.2, mobile, via `npx`, so no new dependency in the lockfile) on each, reruns a failing
  page once, and prints site, page, category and failing audits; exit code 1 under 100.
  - `src/lighthouse-pages.js` (pure): sitemap XML -> pages to measure.
  - `src/lighthouse-results.js` (pure): Lighthouse JSON -> scores and failing audits;
    formatting the summary.
  - `src/static-host.js` (adapter): a folder served over HTTP with gzip and the right types.
  - `scripts/lighthouse.js` (entrypoint, thin): build, serve, run, report.
  - CI: a second job `lighthouse` in `.github/workflows/ci.yml` (Chrome is on the runner).
- **LCP image eager** (FR-001): one pure pass over the rendered `<main>`/body: the first
  `<img>` loses `loading="lazy"` and gets `fetchpriority="high"`. One rule, every component.
- **Favicon** (FR-002): `site-head` falls back to SeedPage's default icon (the logo) when
  the site has none; it is published as `favicon.ico`-equivalent and linked in `<head>` with
  the base path, so the browser never asks the domain root.
- **Heading order** (FR-006): one pure pass over the rendered page: a heading deeper than
  previous + 1 is lowered to previous + 1. Components keep their markup.
- **Link names** (FR-007): repeated generic link texts get an `aria-label` with the
  target's title where the component knows it (teaser, cards, list-pages).
- **Layout shift, target size, contrast, sizes, render-blocking CSS** (FR-003/005/004/008/009):
  fixed in the component CSS, theme CSS and tokens the check names; the existing
  `theme.contrast` pairs (`theme-palettes.test.js`) gain the pairs found.

## Constitution Check

- I: the passes and the result summary are pure modules; serving and Lighthouse live in an
  adapter and a thin entrypoint. OK.
- II: eager image and heading order are one rule each, applied once to the page. OK.
- III: no new dependency (Lighthouse runs with `npx` at a pinned version). OK.
- IV: tests first for every pure module and fix; the Lighthouse run itself is not a unit
  test (network-free unit tests stay offline). OK.
- V: CLI output of the check is maintainer tooling under `scripts/`, like `serve-local`;
  messages in English. OK.
- VI: favicon default and CSP unchanged (no inline styles). OK.

## Complexity Tracking

None.
