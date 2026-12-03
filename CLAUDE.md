# SeedPage

A CMS whose site store is a folder of files, a Git (GitHub) repository or Google Drive,
behind one interface (`docs/design/storage.md`; on Drive, Docs = pages with components
only, Sheets = configuration), and whose output is static HTML served from a CDN (GitHub
Pages / Cloudflare Pages). Pages are edited in the author interface (`author/`, served by
the local service) or, on Drive, in Google Docs. It is meant to become a CMS product. The sample site is Senda
(`docs/design/sample-site.md`); "Agrocatanho" in the fixtures is only demo data.

- **The model (templates, containers, layout, settings, author UI): `docs/design/core-model.md`.**
  It replaces the page/template/layout/site.config parts of the older design documents
  below; where they disagree, it wins.
- Original plan (Portuguese): `docs/plano-cms-drive.md`
- Architecture and modules: `README.md`
- Governance roadmap (roles, audit, author/publish): `docs/design/governance.md`
- i18n and localized content: `docs/design/i18n.md`
- Security, credentials and integrations: `docs/design/security.md`
- Environments and export/import: `docs/design/environments.md`
- Metadata, `<head>`, SEO and integrations: `docs/design/metadata.md`
- Layouts, grid and breakpoints: `docs/design/layouts.md`
- Hosting targets and response headers: `docs/design/delivery.md`
- Themes (CSS/JS packages, scopes, load order): `docs/design/themes.md`
- Components (core catalog, extension levels, component library): `docs/design/components.md`
- Basic edition (installer, setup wizard, starter sites): `docs/design/basic-edition.md`
- Forms (field components, Sheet-defined forms, where answers go): `docs/design/forms.md`
- In-context editing on the preview (edit mode, dialogs, drag and drop into Drive): `docs/design/in-context-editing.md`
- Documentation plan (seedpage.uk/docs, page by page): `docs/design/documentation.md`
- Distribution, tenancy and Google access (open decisions): `docs/design/distribution.md`
- Storage layer (Drive or Git behind one interface, "DAO"): `docs/design/storage.md`
- Sample site "Senda" (WKND design replica, gap list): `docs/design/sample-site.md`
- Product name SeedPage and its logo (what keeps the old technical names): `docs/design/brand.md`

## Commands

```bash
npm test             # node:test, no network
npm run test:coverage  # same, with the coverage gate (run before committing)
npm run build:demo   # build against the in-memory FakeDrive -> ./dist
npm run author:demo  # the author interface on the demo site, in memory (-- --starter <name>: a folder site)
npm run preview      # self-contained preview.html
npm run library -- --theme senda --out dist/library   # component library
npm run starters -- --out dist/starters               # starter sites gallery
npm run google -- create --starter restaurant --name "My Bistro"  # starter in the owner's Drive
npm run wizard                                        # setup wizard in the browser
npm start                                             # SeedPage on this computer, in the browser
node src/mcp-bridge.js                                # stdio MCP bridge for AI agents (SEEDPAGE_HOME set)
node src/build-site.js --root <folderId> --out dist   # real Drive
node src/build-site.js --folder <dir> --out dist      # a folder or Git site
node src/build-all.js sites.json                      # multi-site, see sites.example.json
```

Real Drive: by default the person's own sign-in with the installation's own Desktop app
OAuth client (`npm run google -- client --file …`, then `login`), reading and writing
Drive directly (README "Google access", decided 2026-10-28, `docs/design/distribution.md`).
`SEEDPAGE_GOOGLE_ACCESS=service-account` is for CI publishing (read-only scopes, Workload
Identity Federation, the site folder shared with its e-mail). The Apps Script connector
was removed (2026-11-21).

## Rules

All engineering rules (design, TDD and coverage, language and i18n, security,
environments, comments, commits) are in the constitution:
`.specify/memory/constitution.md`. Read it before changing code; it overrides anything
here. Features go through Spec Kit (`/speckit-specify` → `/speckit-plan` →
`/speckit-tasks` → `/speckit-implement`).

## Project specifics

- Modules: see the table in `README.md`. The core is pure; adapters (`drive-client`
  with `FakeDrive`, `google-clients`, `output-fs`, `themes`,
  `starter-files`, `author-files`, `workspace-fs`, `config` — the only reader of
  environment variables) are injected. Service: `build-queue`, `build-runner`, `build-service`,
  `history-*`, `publish-routes`, entrypoint `serve` (started by `local-service` for
  `npm start`). The Chrome extension was removed (2026-11-21). The author
  interface lives in `author/` (plain JavaScript; its pure rules in `author/model.js`,
  tested from `src/author-model.test.js`).
- Themes live in `themes/<name>/` (manifest `theme.json`); `base` is the default.
- Site folders in Drive: `conf/` (admins: `site`, `policies`, `resources` Sheets,
  `templates/`, `models/`) and `content/` (editors, its sharing decides publishing rights: `pages/`,
  `page-settings/`, `fragments/`, `fragment-settings/`, `assets/`, `data/`, `items/`).
  Content models and items (detail pages generated per channel): core-model §5b. Every
  configuration tab starts with a header row (`key | value` or a records header).
- A page Doc holds only components; containers are one-cell marker tables
  (`container_mode` simple or nested, see core-model §9). Component identity is the named
  range `cms:<id>` around a table. The build only reads; the author interface writes.
- A component is a module in `src/components/<name>.js` (fields, logic, values) plus its
  markup in `src/components/<name>/*.liquid` (feature 020; render with `renderTemplate`),
  added to the registry; the namespace
  test enforces `name`, `name__part`, `name--variant` classes. It also needs `editor`
  (fields, variants, example) and `component.<name>.purpose` in every locale; the editor
  test builds its example in the library. Variations come in the Doc table name
  (`hero (dark)`) and are defined by the component's `editor.variants` or the theme's
  `variants`. Entrypoints: `build-site`, `build-all`, `preview`, `watch`, `build-library`,
  `author-demo`.
- User-facing text: add the key to every `locales/*.json` (English first); the catalog
  consistency test in `src/i18n.test.js` fails otherwise. Every warning code needs an
  `editor.warning.<code>` text.
- Fixtures: `fixtures/docs-builder.js` builds Docs API JSON (`b.table(rows, { id })` adds
  the named range), `fixtures/site-fake.js` is the demo site on the fake Drive,
  `fixtures/build-helpers.js` builds it with parts replaced. `src/docs-fake.js` applies Docs
  API batchUpdate requests for tests; `FakeDrive` writes like the real Drive client. Known real-API
  quirks mirrored there: native Docs and Sheets have no `md5Checksum`, only `modifiedTime`;
  `getDoc` answers in `tabs` (no top-level `body`), read it through `firstTab`.
- Coverage thresholds live in the `test:coverage` script in `package.json`; all three are
  at 90, the constitution minimum, and only go up.
- Commit format example: `Add pagination to list-pages block`.
