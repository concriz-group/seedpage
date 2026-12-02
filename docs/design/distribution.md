# Distribution, tenancy and Google access

Status: **decided 2026-10-28 (owner): model A, self-hosted.** SeedPage is downloaded or
cloned (open source or per company or client, perhaps with a small installer for the
local setup) and runs on each person's computer with **the installation's own Google
Cloud project**. It is not a product that reaches people's Drive through our servers or
an Apps Script. Default access is the person's own OAuth sign-in (Desktop app client of
that project), reading and writing Drive directly; Drive sharing decides who may change
what. The Apps Script connector was removed on 2026-11-21. The
service account stays for CI publishing. Because no public OAuth app of ours exists,
Google's verification and the restricted-scope assessment do not apply (Workspace: an
Internal app; Gmail: a published unverified app, at most 100 people). The rest of this
document records how the decision was reached.

## 1. Open decision: how people use SeedPage

| Model | How a site owner starts | Google access |
|---|---|---|
| **A. Self-hosted / open source** | creates their own Google Cloud project (any name) and a builder service account, shares the site folder with it, runs the build in their CI | their own identities; SeedPage only reads configuration |
| **B. Hosted (SaaS)** | "Sign in with Google", authorizes our app, picks a folder | one OAuth app in our production project, user tokens held by us |
| **Hybrid (open core)** | either of the above | both paths, same core |

Current development assumes **A**: keyless service account, impersonation locally,
Workload Identity Federation in CI (`docs/design/security.md`). Nothing in the core
depends on the choice. Drive access already sits behind the `drive-client` adapter.

Tiers considered by the owner (2026-10-13): a basic tier with what exists (Drive editing,
the Components palette, preview and publish), and a premium SaaS tier with in-context
editing on the preview (`docs/design/in-context-editing.md`).

## 2. Consequences to weigh when deciding

- **Scopes and Google verification.** `drive.readonly` is a restricted scope. A public
  app using it needs Google's OAuth verification plus a yearly third-party security
  assessment. `drive.file` with the Google Picker is not restricted and is Google's
  recommendation. **Spike needed:** whether `drive.file` plus picking a folder gives
  enough access to its contents for the build.
- **User tokens (model B).** Refresh tokens per user, a secret manager, isolation between
  tenants, revocation, and audit. Changes the threat model in `security.md`.
- **Privacy and terms.** LGPD/GDPR as a data processor, privacy policy, terms of use,
  data retention and deletion on account removal.
- **Brand.** The OAuth consent screen shows the app name, logo, domain and privacy
  policy, never the project ID. A brand and a domain are needed before model B or any
  public release.
- **Accounts.** Personal Google accounts (including Google One) and Google Workspace
  must both work. Workspace adds Shared Drives, Groups and admin sharing policies,
  which may block sharing with external service accounts.
- **Cost and operations (model B).** We run the builds: quotas, queues, per-tenant
  limits, billing.

## 3. Naming convention (decided)

- Our Google Cloud projects: `<product>-<environment>`. Project IDs are permanent and
  cannot contain the word "google". Development uses `gdrive-cms-dev` with the builder
  `cms-builder-dev`. Production gets its own project, created once the brand is chosen.
- In model A, each site owner names their projects freely. The documentation
  recommends the same convention but does not require it.
- Project IDs are internal: they appear in service account e-mails and CI configuration,
  not on sites or consent screens.

## 4. Publishing toolbar distribution (feature 006)

- **OAuth scope**: the toolbar's OAuth client asks for `drive.metadata.readonly`, a
  restricted scope.
  - In testing mode (up to 100 test users) or for an internal Workspace app, no review is
    needed.
  - A public app needs Google's verification, and possibly a security assessment.

  That is one more input for the open decision in section 1.
- **Extension**: loaded unpacked during development. For real editors, the options are a
  private Chrome Web Store listing (domain-restricted) or a forced install through
  Workspace policy. A public listing is not planned.

## 5. Where generated sites live (noted 2026-10-10)

Our targets are git branches that hold the generated HTML, so a site repository contains
the published content.
- **Sample sites** (Senda): public repository, which is fine.
- **Client sites**: private repository, and the preview never on a public branch (a host
  with sign-in, such as Cloudflare Access).
- **For comparison**: Adobe Edge Delivery keeps only code in git, and content goes from
  Drive or SharePoint straight to its CDN. A storage or CDN upload target, without git,
  would be our equivalent if clients ask for it.


## 6. Onboarding without a terminal (proposal, 2026-10-12)

> Refined on 2026-10-13: the basic edition is a desktop app with an installer, a setup
> wizard and starter sites (`docs/design/basic-edition.md`). It is built first.
>
> Changed on 2026-11-17: SeedPage on the person's computer is used in their own browser,
> not in windows of an application. It starts like AEM's quickstart (`npm start` now,
> one file to double-click later): the local service runs, the browser opens at the list
> of sites, which shows it is running and shuts it down. An application that wraps a
> browser kept the Docs, Drive and Google sign-in in another browser and opened every
> editor in a window of its own; the author found that out of context and slow. How the
> starter is packaged for non-technical people (a single executable, a small status
> window) is still open. The Electron application (`desktop/`) was removed on 2026-11-18;
> today SeedPage starts with `start.command`, `start.bat` or `start.sh`, which check Node and npm
> and run `npm install` when needed.

Today the setup suits developers only: a terminal, `gcloud`, `gh`, OAuth IDs and an
`.env` file (`npm run serve:local`). A product for non-technical people needs none of
these. Two audiences, two paths.

### Self-hosted (open source, technical owners)

- **One-click deploy**: a "Deploy to Google Cloud" button creates the service (Cloud Run)
  with its identity and storage.
- **Setup page in the service**: the first visit asks for what `serve.env` holds today
  (sites, OAuth client, extension ID). There are no files to edit.
- **Local development** keeps `npm run serve:local`.

### Hosted (the product, non-technical customers)

1. **Sign in with Google**: SeedPage asks for access to the folder the customer picks
   (`drive.file` where possible, see §2).
2. **"Create a site"**: SeedPage creates the Drive folder ready to edit:
   - `conf/` with a `site.config` from the template (feature 008);
   - `content/` with a sample page;
   - sharing with the people the customer names (editors on `content/`).
3. **"Publish to…"**: "Connect GitHub" or "Connect Cloudflare" authorizes through the
   provider's own screen. SeedPage then creates the repository or project and turns on
   hosting itself. There are no tokens and no `gh`.
4. **Extension from the Chrome Web Store**, already pointing at the hosted service. It has
   no options page to fill.
5. Builds, the builder identity, previews and the history run on our side; the build
   service (features 006 and 010) becomes the product's backend.

### Open points

- Writing to the customer's Drive (creating folders, sharing) needs the customer's own
  OAuth consent and a write scope, and so Google's app verification (§2). It must not use
  the builder's identity (`security.md`, "Review before production").
- The hosting connection: a GitHub App and Cloudflare OAuth, each with the least
  permission (one repository or project per site).
- This depends on the business-model decision of §1.

**Roadmap**: after metadata in a Docs tab. The hosted path starts once §1 is decided.
