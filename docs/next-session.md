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
  with a security team: DDoS, WAF). All 12 pages at 100 on Lighthouse. Never published (no
  live build in its history).
- **Logo** (2026-12-02): two seeds forming an S, graphite (`docs/design/brand.md`), in
  `author/logo.svg` and on seedpage.uk (header with the `site-logo` variant `with-name`,
  `favicon.png`).

## 2. Open work, in priority order

1. **Windows** (launch blocker; Git sync against the real GitHub checked 2026-12-02):
   tests pass on windows-latest; left: `start.bat`, `npm start`, the wizard, a folder site
   and a GitHub site on a real Windows machine.
2. **Image descriptions in the editor**: the author interface has no field for an image's
   alt text (`author/model.js`: "changed only in Docs"), so images dropped in the editor
   are described by their file name. Folder sites accept `{ image, alt }`.
3. **seedpage.uk, what is left** (`docs/design/website.md`): read through the four pages
   in the three languages; the screenshots script (step 4); the Learn guides beyond "Get
   started" (step 5); the launch (step 7): published on GitHub Pages with the Pages domain
   `seedpage.uk` on 2026-12-02 (feature 067); left: the Cloudflare DNS records (owner),
   HTTPS enforced once GitHub has the certificate (any next publish asks). The product
   repository is public since 2026-12-02 under MIT, with a new history of one commit (the
   old one in the private `concriz-group/seedpage-archive`), gitleaks in CI, secret
   scanning and push protection, private vulnerability reports, Discussions (#1 welcome,
   #2 sites made with SeedPage). Left: Cloudflare DNS and hello@seedpage.uk forwarding
   (owner), `llms.txt`, social image, adding a GitHub site by its address in the hub.
   Starter repositories (feature 068): `concriz-group/seedpage-starter-<name>`, generated from
   starters/ (`npm run starter-repos`), demos at `<name>.demo.seedpage.uk`, gallery at
   `demo.seedpage.uk` (product Pages, workflow `starters.yml`). Left: the Cloudflare CNAMEs
   (`demo` and `<name>.demo` to concriz-group.github.io); the organization allowing deploy
   keys, then each repo's key (private keys are the DEPLOY_KEY_<NAME> secrets) and the
   variable SYNC_STARTER_REPOS=true, so CI keeps the repositories in step.
   Gaps (code block, steps, callout, comparison table, Learn sidebar) become
   product features as they appear.
4. **056 build from pieces**: only Phase 1 (measurement, `npm run bench:build`) and the
   kept copies of Docs and Sheets are done; Phases 2 to 8 are open
   (`specs/056-build-pieces/tasks.md`), starting with the build-equivalence test.
5. **Packaging for non-technical people**: a single executable or a small status window,
   Node included, macOS signing, icon.
6. **Google access for other people**: the "unverified app" screen
   (`docs/design/distribution.md`).
7. Larger, already designed: forms (`forms.md`), governance (`governance.md`), new
   components from a template and a field schema (`components.md` §6.3).

## 3. Checks still open

- [x] Git sync against the real GitHub (2026-12-02, src/git-repo.js on a private test repo): init, clone, push, merge of different components, a conflict on one component kept as ours and resolved to theirs, an edit made on github.com merged with an unpushed one, a wrong token refused (401). The seedpage-site repository has 100+ commits made by SeedPage. Left: publishing a GitHub-stored site, and deleting `concriz-group/seedpage-sync-test-pode-apagar` (the gh token lacks delete_repo).
- [ ] SeedPage on Windows (see §2.1): `npm ci` and all tests pass on windows-latest (manual `Windows` workflow, 2026-12-02, after `.npmrc` ignore-scripts, `.gitattributes` and templates read with any line endings); `npm start`, `start.bat` and the wizard still need a real Windows machine.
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
