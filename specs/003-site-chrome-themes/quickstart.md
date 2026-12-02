# Quickstart: validating site chrome and themes

1. `npm run test:coverage`: passes, thresholds kept or raised.
2. Demo without new settings (SC-008): `npm run build:demo -- --force`. Pages are unchanged
   except `styles.css` now starts with the `@layer` statement; there are no theme `<link>`
   tags.
3. Chrome (US1): the fake site with `header`/`footer` in `site.config`. Every page has
   `<header class="region region-header">` and `<footer class="region region-footer">`.
   Change only the header fragment's `modifiedTime`; the next incremental build rebuilds all
   pages.
4. Nav (US2): the header's `nav` marks `aria-current` on the matching page. In Chrome at
   375px the menu button toggles the list and Escape closes it; with scripts disabled the
   list is visible.
5. Theme (US3–US5): build with `theme | senda`:
   - pages link `/assets/theme/senda/...-<hash>.css` with `integrity`;
   - fonts are preloaded;
   - `templates`/`blocks` entries appear only where used;
   - a second build keeps every theme file name;
   - a broken manifest (missing file, external `url()`, `@import`) fails the build with a
     clear message.
6. Senda (US6): rebuild the real Senda Drive folder with the header, footer and logo added.
   Compare against `docs/design/sample-site.md` at 375, 900 and 1400px.
