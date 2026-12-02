# Implementation Plan: Software product starter

- `themes/launch/`: `theme.json`, `css/fonts.css` (Inter, `font-display: optional`), `css/launch.css`.
- `starters/product/`: `starter.json` (segment `software`, i18n pt-BR), `conf/site.json` and
  templates, pages, page settings (descriptions, container widths, news posts as `article`
  with date and tags), fragments, `data/<lang>/plans.json`, `images/` (four app screens).
- Tests: the starter lists in `starters.test.js` and `wizard-server.test.js`; everything else is
  covered by the existing starter, theme, palette, box and Lighthouse checks.
