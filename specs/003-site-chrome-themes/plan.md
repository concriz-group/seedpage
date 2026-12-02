# Implementation Plan: Site Chrome and Themes

**Branch**: `003-site-chrome-themes` | **Date**: 2026-10-10 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/003-site-chrome-themes/spec.md`

## Summary

Header and footer become fragment regions added to every page before templates apply. They
reuse fragment resolution, link resolution, images and dependency tracking. A logo from
`site.config` goes through the image pipeline. A `nav` component (render, CSS, small client
script) turns a Doc list into an accessible menu with a collapse breakpoint derived from the
grid.

Themes are folders in git, read by an adapter. They are validated and resolved
(`extends`, options) by pure modules, and selected per page by template, blocks and opt-ins.
Theme files are published with content-hashed names, CSS wrapped in cascade layers, and
integrity attributes. `styles.css` declares the layer order and wraps the CMS sections.

The CMS ships an empty `base` theme, which is today's look, and a `senda` theme replicating
WKND with self-hosted OFL fonts. `render.js` is split first. Design decisions:
[research.md](research.md).

## Technical Context

**Language/Version**: JavaScript, Node.js ≥ 20 (CommonJS); CI on Node 22; local Node 26

**Primary Dependencies**: none new at runtime. Font files come from `@fontsource`
packages via `npm pack` at development time and are committed with `OFL.txt`.

**Storage**: themes in `themes/<name>/`; published under `/assets/theme/` and `/assets/cms/`;
theme fingerprint in `build-state.json`

**Testing**: `node:test` + `node:assert`; `npm run test:coverage` (90/90, branches ratchet 85);
browser checks for the nav and Senda in Chrome

**Target Platform**: Node CLI producing static HTML/CSS/JS; evergreen browsers (cascade
layers, container queries, ES modules)

**Project Type**: CLI / static site generator (single project)

**Performance Goals**: theme files read and hashed once per build; pages reference only the
files they use

**Constraints**: self-hosted assets only; no code from Drive; works without scripts;
existing sites unchanged

**Scale/Scope**: 2 themes, ~10 manifest entries for Senda, 1 new component (`nav`),
6 warnings, 9 theme error codes

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I. Single responsibility, ports and adapters | `render.js` split before growth; `chrome`, `theme-manifest`, `theme-assets`, `theme-output`, `components/nav` are pure; `themes.js` is the only file reader for themes | PASS |
| II. One source of truth | header/footer reuse fragment resolution; one hashed publisher for theme and CMS component files; one list parser (`cellList`) for future components | PASS |
| III. Simplicity | no bundler, no external URLs, no render plugins; `base` is an empty theme | PASS |
| IV. Test-first | every module test-first; manifest errors and selection rules table-tested; coverage kept or raised | PASS |
| V. English codebase, multi-locale product | nav and logo texts from catalogs; theme errors translated by the CLI via `cli.theme.*` | PASS |
| VI. Security by default | theme code only from git; strict manifest and CSS `url()` validation; no external references; SRI on every theme and component file; Drive only selects names, options and tokens | PASS |
| VII. Environment isolation | the theme is pinned per environment later (`environments.md`); nothing environment-specific added | PASS |
| VIII. Drive owns content | header, footer, logo and menu items are Drive content; code is not | PASS |

Post-design re-check: PASS. Complexity Tracking: not needed.

## Project Structure

```text
themes/
├── base/theme.json                 # empty: today's look
└── senda/
    ├── theme.json
    ├── css/ (base, chrome, article, blocks/*.css)
    ├── fonts/ (*.woff2, OFL.txt)
    └── images/ (social icons .svg)
src/
├── render.js                       # page shell and regions only
├── render-blocks.js                # block renderers (moved)
├── components/nav.js               # nav render + CSS + collapse breakpoint
├── components/nav.client.js        # browser script, published hashed
├── chrome.js                       # header/footer/logo per page
├── themes.js                       # adapter: reads theme folders
├── theme-manifest.js               # validation, extends, options, ThemeError
├── theme-assets.js                 # per-page selection and tags
├── theme-output.js                 # layers, url rewriting, hashing, integrity
├── parse-doc.js                    # cellList
├── styles.js                       # layer statement, cms.* and site layers, theme tokens
├── pipeline.js                     # wiring
└── cli.js / build-site.js          # ThemeError translation
locales/*.json                      # site.nav.*, site.logo.home, editor.warning.*, cli.theme.*
fixtures/site-fake.js               # header/footer fragments, logo asset
docs/design/themes.md               # status updated, decisions linked
```

## Delivery order

1. Refactor: split `render.js` into page and blocks (no behavior change).
2. `cellList` in `parse-doc`.
3. US2 core: `components/nav.js` render and CSS; `nav.client.js`; visitor texts.
4. US1: `chrome.js`, header/footer injection, logo through the image pipeline, warnings;
   current-page path passed to render.
5. Layers: `styles.js` order statement and wrapping (US4 foundation).
6. US5/US3: `themes.js`, `theme-manifest.js` (errors and extends), `theme-output.js`
   (hashing, layers, `url()`), `base` theme, CLI error translation.
7. US4: `theme-assets.js` selection and tags; options; render wiring; theme fingerprint in
   state.
8. Nav collapse breakpoint from grid and layouts; CMS component script through the publisher.
9. US6: `senda` theme (fonts via `npm pack`, CSS) and the Senda Drive header and footer.
   Real build and browser check.
10. Docs: `themes.md`, `components.md` status, README, CLAUDE.md.
