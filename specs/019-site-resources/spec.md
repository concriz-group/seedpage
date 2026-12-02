# Feature Specification: Site Resources (CSS and JS from conf/)

**Feature Branch**: `019-site-resources` | **Created**: 2026-10-13 | **Status**: Draft

**Input** (owner, 2026-10-13): "a list of paths to CSS and JS files loaded on every page,
or only on given templates or layouts". Decisions: the files live in `conf/` (admins
only), and JavaScript from there is allowed.

## User Stories

1. **Site-wide files (P1).** An admin uploads `site.css` and `analytics.js` to
   `conf/resources/` and lists them in the new `resources` tab of `site.config`:

   ```
   path         | where
   site.css     |
   analytics.js | *
   ```

   Every page loads them.
2. **Files for some pages (P1).** `where` takes `template:<name>`, `layout:<name>`,
   path patterns (`/magazine/**`, as in the `metadata` tab), or a comma list of these.
   For example, `js/menu.js | template:restaurant` loads only on pages using the
   `restaurant` template.
3. **Mistakes are visible (P2).** A listed file that does not exist, a type other than
   `.css` or `.js`, or a template or layout that does not exist gives a warning.

## Requirements

- **FR-001**: Files live in `conf/resources/` (subfolders allowed); `path` is relative to it.
- **FR-002**: Files are published with content-hashed names under `/assets/site/`, with
  an integrity value (SRI), like theme files. CSS loads in `<head>` inside the `site`
  cascade layer (after the theme). JS loads as a module at the end of `<body>`, in tab
  order.
- **FR-003**: A change to the tab or to any listed file rebuilds the site.
- **FR-004**: Content editors (`content/`) cannot add code: only `conf/` is read. This is
  a deliberate exception to "Drive never supplies code", recorded in
  `docs/design/security.md` and `docs/design/themes.md`.
- **FR-005**: `url()` in a resource CSS is left as written: use absolute addresses or
  `data:`.
