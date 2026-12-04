# Next session: where we stopped (2026-12-02)

The state of the code, the open work in priority order, the checks never run, and how to
bring the local test environment back. Older history is in git and in each `specs/NNN-*/`
folder.

## 1. State of the code

- `main` has features up to 065 merged (PR #65, 2026-12-01). Recent ones: Cloudflare Pages
  as a second publish target (058), the `seedpage` theme (059), the publish destination
  chosen in one place (060), deleting leftovers (061), storage wording (062), the start
  address and languages (063), agent tools for texts, menus and fragments (064), editor gaps
  (065).
- Storage: a site lives on Google Drive, in a folder, or on GitHub (Git sync with the
  SQLite outbox, `docs/design/storage.md`).
- Starters: ten (the nine of the redesign plus `product`), all at Lighthouse 100
  (`npm run lighthouse`, run locally before commits that change published HTML).
- **Senda** is live at https://concriz-group.github.io/senda-site/en/ and `/pt-br/`.
- **seedpage.uk site**: repository `concriz-group/seedpage-site` (GitHub storage, theme
  `seedpage`), kept on this computer under `SEEDPAGE_HOME=~/seedpage-website/home` (the
  site at `home/sites/seedpage-site`, in step with GitHub, outbox empty on 2026-12-02).
  Written in en, pt-BR and es: home (slogan "Another week, another hacked website. Not
  yours.", chosen 2026-12-02), features, get started (`guide`), open source, header and
  footer. The home has the security bands (four teasers alternating sides with the
  `image-right` variant, SVG illustrations in `content/assets`, the fourth for companies
  with a security team: DDoS, WAF). Live at https://seedpage.uk (HTTPS enforced
  2026-12-02). Docs section (2026-12-02): `/docs/` with tutorial, authors, component
  catalog (from the registry and the locales, linking the library at
  https://demo.seedpage.uk/library/), developers, administrators, AI, in the three languages,
  template `docs` (side menu fragment `docs-menu`, `docs-pager`, toc in a right column on
  lg). Its pages were written by a generator kept outside the repository; edit them in
  SeedPage from now on. All pages at 100 on Lighthouse, live.
- **Logo** (2026-12-02): two seeds forming an S, graphite (`docs/design/brand.md`), in
  `author/logo.svg` and on seedpage.uk (header with the `site-logo` variant `with-name`,
  `favicon.png`).

## 2. Open work, in priority order

1. **Windows** (launch blocker; Git sync against the real GitHub checked 2026-12-02):
   tests pass on windows-latest; on a real Windows machine (2026-12-04) `start.bat`, the
   wizard and a folder site in the editor work, after two fixes found there (no HOME: the
   SeedPage home moves to USERPROFILE; a relative workspace hid the preview's files, so the
   editor showed pages without styles). A GitHub site and a Publish from Windows checked the same day: done.
2. **Image descriptions in the editor**: done 2026-12-02 (feature 079): a Description field
   under the image in the component dialog, written as the text of the link to the image
   (the published alt) on Drive, folders and GitHub; a Doc's own image says to change it in
   Google Docs.
3. **seedpage.uk, what is left** (`docs/design/website.md`): read through the four pages
   in the three languages; the screenshots script (step 4); the Learn guides beyond "Get
   started" (step 5); the launch (step 7): published on GitHub Pages with the Pages domain
   `seedpage.uk` on 2026-12-02 (feature 067); left: the Cloudflare DNS records (owner),
   HTTPS enforced once GitHub has the certificate (any next publish asks). The product
   repository is public since 2026-12-02 under MIT, with a new history of one commit (the
   old one in the private `concriz-group/seedpage-archive`), gitleaks in CI, secret
   scanning and push protection, private vulnerability reports, Discussions (#1 welcome,
   #2 sites made with SeedPage). hello@seedpage.uk forwards to the owner (Email
   Routing, 2026-12-02). Social image done 2026-12-02 (share images are a 1200x630 JPEG; per-language cards
   `share-<lang>.png` on seedpage.uk, live at its next Publish). Adding a GitHub site by its
   address in the hub: done 2026-12-02 (feature 080).
   Starter repositories (feature 068): `concriz-group/seedpage-starter-<name>`, generated from
   starters/ (`npm run starter-repos`), demos at `<name>.demo.seedpage.uk`, gallery at
   `demo.seedpage.uk` (product Pages, workflow `starters.yml`). CNAMEs, deploy keys and
   SYNC_STARTER_REPOS are in place; HTTPS enforced on all but `restaurant.demo` (its
   certificate was still pending at 19:30 on 2026-12-02).
   Docs components done (069: `code`, `note`, `pager`, `nav (side)`); still missing:
   steps and a comparison table.
4. **056 build from pieces**: Phase 1 (measurement, `npm run bench:build`), Phase 2 (the
   build-equivalence test, 2026-12-02, starters as folder sites) and the kept copies of Docs
   and Sheets are done; Phase 3 (the header the same on every page: the menu's current page
   and the switcher's translation set by their scripts) done 2026-12-02; Phase 5 within a
   build done 2026-12-03 (a quadratic list lookup fixed, header and footer rendered once per
   language: header change at 3000 pages 8 s -> 3 s, 36 s -> 7 s with a big menu). Keeping
   page content between builds is postponed (risk of stale pages for about 2 s at 3000
   pages); Phase 6 done 2026-12-03 (a page added, moved or removed rebuilds only the pages
   whose menus, lists, links or switcher show it). Phase 7 done 2026-12-03 (every target met
   but SC-004 on the bench, whose posts all carry related lists) and Phase 8 (docs) done
   2026-12-03. Left: a header change published on a real Drive site (owner's sign-in), and
   page content kept between builds if ever needed (`specs/056-build-pieces/tasks.md`).
5. **Packaging for non-technical people**: a single executable or a small status window,
   Node included, macOS signing, icon.
6. **Google access for other people**: the "unverified app" screen
   (`docs/design/distribution.md`).
7. **A visual rich text editor**: done 2026-12-03 (feature 081). Tiptap (MIT, pinned,
   bundled into `author/tiptap.js` by `npm run vendor:tiptap`, author interface only) edits
   rich text fields (of components and of content items), the text of title-and-text and Edit text: paragraphs, headings, lists,
   bold, italic and links inside a line, kept as `runs` in the same cell (Docs, page files,
   agents). Published pages stay script-free. List fields keep the plain box.
8. Larger, already designed: forms (`forms.md`), governance (`governance.md`), new
   components from a template and a field schema (`components.md` §6.3).
9. **A page-not-found page**: done 2026-12-02 (feature 077): `/404.html` from a page at
   `/404/` of the main language, or a plain default; in every starter and on seedpage.uk
   (en, pt-BR, es; live at its next Publish).
10. **`llms.txt` and GEO**: `llms.txt` done 2026-12-02 (feature 078), beside the sitemap.
   Left (`specs/078-llms-txt/spec.md`, Later): a setting to leave it out, `llms-full.txt`,
   answer-shaped text on seedpage.uk's docs (a question as heading, the answer first).

## 3. Checks still open

- [x] Git sync against the real GitHub (2026-12-02, src/git-repo.js on a private test repo): init, clone, push, merge of different components, a conflict on one component kept as ours and resolved to theirs, an edit made on github.com merged with an unpushed one, a wrong token refused (401). The seedpage-site repository has 100+ commits made by SeedPage. Left: publishing a GitHub-stored site, and deleting `concriz-group/seedpage-sync-test-pode-apagar` (the gh token lacks delete_repo).
- [x] SeedPage on Windows (see §2.1): `npm ci` and all tests pass on windows-latest (manual `Windows` workflow, 2026-12-02, after `.npmrc` ignore-scripts, `.gitattributes` and templates read with any line endings); `start.bat`, the wizard and a folder site checked on a real machine 2026-12-04 with a GitHub site and a Publish.
- [ ] 037 T034: content types on a Drive copy of Senda.
- [ ] 029 T006: **update** a translation after changing one sentence of the original.
- [ ] A **second Google account** with read-only access: no Publish button, a forced
  publish refused (it must be a test user of the OAuth app).
- [ ] **Two simultaneous Publish presses**: one build, both see its result.
- [ ] A full "Create my site" from `npm start`'s list of sites, with Google's Allow.
- [x] 049 T013: the `lighthouse` job is in `.github/workflows/ci.yml`.

## 4. Bringing the local test environment back

1. **Sites file** `~/seedpage-local/sites.json` (outside the repo) lists Senda (root
   `1NuZqGI6XcmrdfjOri0tB4_l_wEPgpefT`, live target `concriz-group/senda-site`).
2. **Build service**: `npm run serve:local` reads `~/seedpage-local/serve.env` (no
   secrets; `SEEDPAGE_HOME=~/seedpage-local/home` holds the Google and GitHub sign-ins)
   and takes the deploy token from `gh auth token`. Previews at
   `http://senda.localhost:8787/`. Stop it with `pkill -f src/serve.js`.
3. **SeedPage in the browser**: `npm start`.
4. **AI agents**: the `seedpage` MCP server needs AI turned on in the SeedPage console and
   the current key copied to the agent.
5. **Builder credentials**: Application Default Credentials impersonating the builder
   service account; `gcloud auth application-default login` if dropped.

## 5. Before production

The Senda folder is shared with the builder service account as Editor (allowed for the
sample site until the product is stable); lower it to Viewer and review identities
(`docs/design/security.md`). Before making the product repository public: a secrets and
history review.
