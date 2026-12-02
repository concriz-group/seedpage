# Quickstart

1. `npm run test:coverage` passes. The golden test shows the demo site gives the same files
   in the flat and in the new layout (SC-001).
2. `npm run build:demo`: the demo site (new layout, headers on every tab) builds with no
   configuration warning.
3. `npm run config:template -- --out /tmp/site.config.xlsx`; upload it to a scratch Drive
   folder `conf/` as a Google Sheet named `site.config`; every tab has its header and one
   example row. A build of that folder shows no tab warning (SC-003).
4. Senda in Drive (after confirming the change): create `conf/` and `content/`, move the
   items as in [contracts/site-folder.md](contracts/site-folder.md), add the headers.
   Preview from the toolbar: same pages as before, no `flat_site_layout` warning, nothing
   rebuilt except what changed.
5. Share only `content/` with a second Google account as Editor: Preview and Publish work;
   `conf/` cannot be opened (SC-002). As Viewer: Preview only, a forced publish is refused.
6. Leave one tab without its header: the build warns once with the row to add, and the
   site is unchanged (SC-004).
