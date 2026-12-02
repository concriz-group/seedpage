# Feature Specification: Lighthouse 100 for every published site

**Feature Branch**: `049-lighthouse-100`
**Created**: 2026-11-25
**Status**: In progress

## Why

A static site on the edge should be as fast and clean as a page can be, and SeedPage wants to
say so on seedpage.app: every site it publishes scores 100 on Lighthouse in performance,
accessibility, best practices and SEO, with nothing to tune. Measured on 2026-11-25
(`docs/design/website.md`), the nine starters and the live Senda site score 91-100,
95-100, 96 and 92-100, with Senda's Portuguese home at 82 in performance. Every cause is in
the product (generator, components, themes), so the fix is there, and a check keeps it true.

## User Scenarios

1. A person creates a site from any starter and publishes it. Lighthouse (mobile) on its home
   page and on its other pages gives 100 in the four categories, without them changing
   anything.
2. The page's main picture (the hero, the first card image) shows as fast as the text: it is
   not deferred, and it is requested before the stylesheet's images.
3. The browser asks for `/favicon.ico` and finds the site's icon; the page names it in its
   head. A site without a logo gets a default icon.
4. A visitor opens a page whose menu is enhanced by script: nothing below the menu moves when
   the script runs.
5. A theme author writes a text color too light for its background: the theme check names
   the pair and its ratio and fails, before any site ships with it.
6. A visitor on a phone can tap every carousel dot without hitting its neighbor.
7. A list of pages under a page title is announced as the next heading level, not one level
   skipped.
8. Several "Read more" links on one page each say, to a screen reader and a search engine,
   which page they open.
9. A maintainer opens a pull request that makes a starter score 99: the CI check fails and
   names the site, page, category and audit.

## Requirements

- **FR-001**: The first image of a page's main content that may be its largest element is
  loaded eagerly with high fetch priority; every other image stays lazy.
- **FR-002**: Every published site has `/favicon.ico` (and the icon declared in `<head>`),
  made from the site's logo when it has one, otherwise SeedPage's default.
- **FR-003**: Components enhanced by script (nav, and any other found by the check) keep the
  same box before and after the script; no layout shift is caused by them.
- **FR-004**: A theme check computes the contrast of the theme's text/background pairs
  (body, headings, links, buttons, eyebrows, text over hero images where the theme sets an
  overlay) and fails under 4.5:1 for normal text and 3:1 for large text. Every shipped theme
  passes it.
- **FR-005**: Interactive controls in components (carousel indicators and the like) have a
  tap target of at least 24x24 CSS pixels.
- **FR-006**: Headings inside components follow the outline of the page: a component's own
  heading level is the next one after the heading above it, never skipping a level.
- **FR-007**: Links whose visible text is generic and repeated (a component's "Read more",
  "Learn more") carry an accessible name that includes their target's title.
- **FR-008**: Image `sizes` follows the width the layout gives the component (content, band
  or full), not always `100vw`.
- **FR-009**: The stylesheet does not delay the first render beyond what Lighthouse scores
  as 100: what the first screen needs arrives with the page, the rest without blocking.
- **FR-010**: A CI job builds the nine starters, serves them as a static host would (with
  compression and a network round trip), runs Lighthouse mobile on the home page and one inner page
  of every language of each, and fails when any category is under 100, naming site, page,
  category and failing audits.
- **FR-011**: Starter content that breaks a rule above (low contrast tokens in a starter's
  `theme` tab, headings in a wrong order) is fixed in the starter.

## Success Criteria

- **SC-001**: Each of the nine starters: 100 in performance,
  accessibility, best practices and SEO on every page the CI measures.
- **SC-002**: Senda rebuilt and republished from this version: 100 in the four categories on
  `/en/` and `/pt-br/`.
- **SC-003**: The CI check fails on a deliberately regressed page (a lazy hero, a low
  contrast token) and passes again when it is reverted.

## Assumptions

- Lighthouse version and settings are pinned (mobile, default throttling). Scores vary by a
  point between runs; the check reruns a page once before failing it.
- Compression and cache lifetimes are the host's job and out of scope; the CI server
  compresses as GitHub Pages and Cloudflare do.
- The check measures the starters in CI (the demo site is test data with placeholder images); Senda (on Drive) is measured by hand
  after publishing.

## Out of scope

Host response headers (cache, CSP), Cloudflare Pages as a target, image formats beyond what
the build makes today.
