# Quickstart: validating responsive layouts

Prerequisites: `npm ci`. Everything runs against the fake Drive.

1. Gate: `npm run test:coverage` passes with thresholds unchanged or higher.
2. Baseline (SC-001): `npm run build:demo -- --force`; open `dist/` pages at 375px, 900px
   and 1400px wide. `/produtos/racao-premium/`: hero full width (fixed defect: no longer
   half width), `main` 8/12 + sidebar 4/12 from 52rem, stacked below.
3. Presets (US1): set the demo `grid` tab to `extends | bootstrap-5` in
   `fixtures/site-fake.js` (or the corresponding test); `styles.css` contains
   `@media (min-width: 576px)` … `(min-width: 1400px)` and `--grid-container: 1320px`.
4. Overrides: add `breakpoints` rows `md | 800px` and `xxl | 1600px | 1520px`; the CSS shows
   800px for `md` and a new 1600px block.
5. Per-breakpoint layout (US2): a layout with `width-sm/md/lg` = `12/8/9` and `12/4/3`
   produces explicit `grid-column` lines per breakpoint; `hidden` produces `display: none`.
6. Containers (US3): `styles.css` has `container-type: inline-size` on regions and no
   `@media` inside block rules (`/usr/bin/grep -n "@media" dist/styles.css` only shows grid
   and reduced-motion rules).
7. Shared grid (US4): covered by tests with two fake sites sharing one Sheet; changing its
   `modifiedTime` makes `planBuild` return `full: true`.
8. Minimal site (US5): a fake site with only `site.config` and `/pages/` builds with zero
   layout warnings and `layout-single-column` on `<body>`.
9. Warnings: invalid values (`wide`, `-10px`, `width-xxxl`, `main | hidden`) appear in the
   report in `pt-BR` with links to the Sheet.
