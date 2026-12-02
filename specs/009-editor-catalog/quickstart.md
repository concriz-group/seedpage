# Quickstart

1. `npm run test:coverage` passes. The editor test builds every component's example with no
   warning (SC-001).
2. `npm run library -- --theme senda --out dist/library`, then open `dist/library/` with a
   static server. Every component has a page with each variant, and a link crawl finds
   zero failed requests (SC-003).
3. Restart the service and reload the extension.
4. In a Senda Doc, open Components:
   - the list shows core components, `article-teaser` (theme) and `trip-teaser`
     (`site.config`);
   - searching "teaser" narrows it.
5. Copy `trip-teaser`, paste at the end of the Doc, replace the `[Image]` cell with an
   image, then Preview. The page shows the new teaser and the toolbar reports no warning
   (SC-002: under one minute).
6. Sign in with an account without access: no toolbar. With Viewer access: the panel
   works.
