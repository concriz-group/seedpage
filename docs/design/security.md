# Security: credentials, integrations and untrusted content

Status: proposal; items marked **Now** apply to the current code. Open decisions are
marked **Decision**.

## Threat model (short)

| Threat | Main control |
|---|---|
| Leaked long-lived credential (key file, token) gives access to Drive or the deploy target | No long-lived keys; short-lived federated credentials; least privilege; secret scanning |
| Anyone with write access to a Drive folder injects script or iframes into the public site | Treat all Drive content as untrusted: escaping, embed allowlist, CSP |
| Compromised dependency or CI action | Minimal dependencies, lockfile, pinned actions, automated audits |
| Hijacked CMS session approves or publishes | OIDC sign-in, short sessions, CSRF protection, capability checks on every action |
| Non-production site indexed or exposed | `noindex`, closed `robots.txt`, access-protected preview hosts |

## Credentials and identities

### Principles

1. **No long-lived keys where a short-lived alternative exists.** Google recommends
   against service account key files; prefer federation and impersonation.
2. **One identity per job, per environment.** The builder, the publisher and the
   content-operations job (export/import, sharing) are different identities with
   different permissions. `prod` never shares an identity with other environments.
3. **Least privilege.** Read-only scopes for anything that only reads. Write scopes only
   where a feature needs them, on that feature's identity.
4. **Secrets never live in the repo, in Drive, or in logs.**

### Publishing toolbar and build service (feature 006)

- **Extension sign-in**: Google OAuth through `chrome.identity.launchWebAuthFlow` with
  `openid email drive.metadata.readonly`.
  - The token lives in memory only: `chrome.storage.session`, which is never written to
    disk, is cleared when the browser closes, and is closed to content scripts and pages.
    Plain service worker variables were not enough: Chrome stops an idle worker after
    about 30 s, which signed editors out without notice.
  - `drive.metadata.readonly` is used once per request by the service, to read the
    editor's `capabilities` on the site folder:
    - readable means Preview;
    - `canEdit` means Publish.
- **Service checks**:
  - the token at Google's token information endpoint (sent in a POST body, never in a
    URL): audience equal to the extension's client, unexpired, verified email;
  - answers are cached by a hash of the token, never the token itself.
- **Builds** read Drive with the builder service account only, never with the editor's
  token.
- **Deploy token**:
  - the one secret, a fine-grained token limited to the site repositories with contents
    read/write;
  - stored in Secret Manager, exposed to the service as `SEEDPAGE_DEPLOY_TOKEN`, rotated every
    90 days;
  - given to git through `http.extraHeader` in its environment, never in a URL, an
    argument or a log.
- **CORS** answers only the extension's origin and the configured site origins; other
  origins are refused before sign-in.
- **History**: an allow-list of fields, so tokens cannot be recorded by mistake.

### Google (Drive, Docs, Sheets, Activity)

| Context | How it authenticates |
|---|---|
| CI / scheduled builds (GitHub Actions) | **Workload Identity Federation**: the workflow's OIDC token is exchanged for a short-lived token of the builder service account. No JSON key stored anywhere. |
| Local development | `gcloud auth application-default login`, then **impersonate** the dev builder service account. No key file on disk. |
| Long-running service (watcher, admin backend), if one exists | Runs on GCP with an attached service account (metadata server), no key. |
| Fallback when federation is not possible | JSON key in a secret manager (never on disk in the repo folder), rotated every 90 days, alerts on use from unexpected places. |

Scopes:
- builder: `drive.readonly`, `documents.readonly`, `spreadsheets.readonly` (**Now**);
- content operations (export/import, comment mirroring): `drive` or `drive.file`, and
  `documents` for link rewriting, on a separate identity;
- Drive Activity ingestion: `drive.activity.readonly`.

**Decision / to verify:** service accounts have no Drive storage quota of their own, so
files they *create* (copies during import, for example) fail in a personal `@gmail.com`
My Drive. On a Shared Drive (Workspace) this works. For a personal Drive, write
operations should run with the **user's own OAuth consent** (offline refresh token kept
in a secret manager, encrypted), not as a service account. A spike must confirm this
before the export/import feature is designed in detail.

**Review before production (agreed 2026-10-11):**
- The dev builder (`cms-builder-dev`) is an **Editor** on the Senda folder. With the
  owner's consent it may write to the dev sample sites when no owner sign-in is
  available, until the product is stable (first use: header rows in `site.config`). The
  CMS code itself still requests read-only scopes. Before production, lower it to
  **Viewer**; builds and previews only read.
- Revisit the split of responsibilities and identities once there is a stable release:
  - the builder only reads;
  - editors act with their own sign-in (toolbar, the planned "insert component" palette);
  - automated content operations get their own identity with write access only where
    needed.

### GitHub (publishing)

- Publishing from Actions uses the built-in `GITHUB_TOKEN` with explicit minimal
  `permissions:` per workflow (`contents: read`, `pages: write`, `id-token: write`).
- Cross-repo publishing (site output in another repo) uses a GitHub App or a fine-grained
  token restricted to that repo with an expiry, never a classic personal token.
- `prod` deploys go through a GitHub **environment** with protection rules (allowed
  branches, optional required reviewer), and the environment holds its own secrets.

### Where secrets live

| Where | What |
|---|---|
| GitHub environment secrets | CI-only values that cannot be federated |
| GCP Secret Manager | runtime secrets of any service (refresh tokens, webhook secrets) |
| Local `.env` (git-ignored) | developer-only values, never production secrets |

- `config` module is the only place that reads secrets or environment variables; it
  validates them at startup and fails fast with a message that names the missing key,
  never the value.
- Logs and error reports redact tokens, `Authorization` headers and signed URLs
  (`contentUri` included).
- Repo settings: secret scanning and push protection on. A pre-commit secret scan
  (e.g. gitleaks) runs locally and in CI.

## Reading and writing Drive without our service account (feature 023, 2026-10-28)

The Apps Script connector of earlier versions (`connector/Code.js`, deprecated 2026-10-28)
was removed on 2026-11-21: it was too slow. No script runs in the owner's account.

- **Owner sign-in** (`user`, the default since 2026-10-28, see `distribution.md`): the
  installation's own Desktop app OAuth client, scopes `drive`, `documents` and
  `spreadsheets` (reads and writes as the person; Drive sharing limits it), refresh token
  in `~/.seedpage/google-user.json`
  (owner-only).
- The "Desktop app" client secret ships with the application; Google treats it as public
  for installed apps, and PKCE protects the sign-in.

## AI agents through MCP (feature 031, 2026-11-19)

The local CMS offers its author operations to the person's own AI agent as an MCP server.
Threats: another program on the computer, or a web page, writing to the person's Drive
through it. Decisions:

- Off by default; turned on in the console. Its key (32 random hex characters) lives in
  `<SeedPage home>/workspace/agents.json`, readable by the person only, never in Drive, the
  repository or logs; **New key** replaces it at once (compared in constant time).
- Only `127.0.0.1`/`localhost`/`[::1]` as the request's host and no `Origin` header: a
  browser page cannot call it, even through a name pointed at this computer (DNS
  rebinding). The service listens on this computer only.
- The tools are the console's operations, under its rules (templates, policies, names); no
  tool changes code, themes or `conf/resources`. Agents are told to plan and wait for
  agreement; deleting tools are marked destructive; deleted pages go to Drive's trash.
- Rejected: OAuth for MCP (for remote servers; nothing gained on one computer), no key on
  localhost (any local process could write the person's Drive).

## The person's AI provider key (feature 032, 2026-11-20)

The console's AI chat calls an AI provider with the person's own API key. Threats: the key
leaking (to Drive, the repository, logs, the browser, the published site), and the AI
changing the site without the person agreeing. Decisions:

- Providers: Anthropic, OpenAI, Google Gemini, OpenRouter, each with the person's own key;
  or Anthropic through the sign-in its `ant` tool keeps on the computer, where SeedPage
  keeps no key at all.
- The key is pasted in the console, tested, and kept in `<SeedPage home>/workspace/ai.json`
  (mode 0600). The API answers it only as its last 4 characters; only the local service
  sends it, to the provider. Conversations stay in `<SeedPage home>/workspace/chats/` (0600).
- The model has no tool that writes: it reads, and proposes a plan; the steps run only when
  the person clicks **Apply**, through the console's operations and rules. Deleting steps
  are marked in the plan.
- The chat routes are on the author address with the same Origin rule as the console's
  other writes.
- Rejected: calling the provider from the browser (the key in the page); signing in with a
  consumer subscription (the providers' terms do not allow it in other products).

## Code from conf/ (feature 019)

Decided by the owner on 2026-10-13: CSS and JavaScript files in `conf/resources/`, listed
in the `resources` tab of `site.config`, and component scripts in `conf/components/<name>/<name>.js`
(feature 020), are published on the site as they are. Whoever
can edit `conf/` can therefore run scripts on the public site, so `conf/` must be shared
only with people trusted with the site's code. `content/` (editors) never supplies code.
The files get integrity values (SRI). When the CSP of `docs/design/delivery.md` arrives,
they are served from the site's own origin, so `script-src 'self'` still holds.

## Untrusted content

Already in place (**Now**): HTML escaping, iframe allowlist with `sandbox`, `video`
only by extracted ID, no Google image URL survives in the output.

To add:
- **Content-Security-Policy** (done in feature 021, `src/csp.js`): `default-src 'self'`,
  `script-src 'self'`, `style-src 'self'`, `frame-src` limited to the embed allowlist,
  `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, and `frame-ancestors 'self'`
  where headers are read. No inline script is left: the search script is a published file.
- `Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff`,
  `Permissions-Policy` with everything off by default.
- Image processing limits: maximum input pixels and bytes in `sharp`, to stop
  decompression bombs; SVG is either rejected or sanitized, never passed through.
- Link `href` only for `http(s)`, `mailto`, `tel` and internal paths; `javascript:` and
  `data:` URLs become warnings.

## Supply chain and CI

- `npm ci` from the committed lockfile; Dependabot (or Renovate) for updates;
  `npm audit --audit-level=high` in CI.
- Third-party actions pinned to a commit SHA; workflows declare `permissions:`
  explicitly, defaulting to read.
- Branch protection on `main`: CI required, no force pushes.

## CMS sign-in (governance module)

- Google OIDC with PKCE and `state`; verify the ID token's issuer, audience and expiry.
- Session in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie; short lifetime; CSRF token
  on state-changing requests.
- Every action checks a capability (see `governance.md`); denials are audit events too.
