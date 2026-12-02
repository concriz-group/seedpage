# Governance: roles, audit trail and author/publish

Status: proposal. Nothing here is implemented yet. Open decisions are marked **Decision**.

## Scope: core vs. Governance module

SeedPage ships in two layers:

- **Core (now).** Single owner, e.g. a personal blog: one person writes, previews and
  publishes. No roles, no approvals, no database. What the core does need now is the
  **preview → publish** step (an explicit publish instead of auto-publish), immutable
  builds and rollback, because they protect even a one-person site.
- **Governance module (later, optional, enabled per site).** Roles and capabilities,
  configurable approval workflows, audit trail and timelines, as described below.
  A site without it behaves exactly like the core.

To keep the module a plug-in rather than a rewrite, the core exposes from day one:

1. **An authorization port** `can(actor, capability, resource)`. The core implementation
   always returns true for the owner. The module replaces it.
2. **A release service** (`preview`, `publish`, `rollback`) that every UI and CLI goes
   through. Nothing promotes a build by writing files directly.
3. **Domain events** (`build.succeeded`, `release.published`, ...) emitted to an event
   port. The core sink is a log line or a JSON file next to the build; the module's sink
   is the database.
4. **A publish policy** `beforePublish(release)`. Core: allow. Module: run the configured
   workflow (e.g. "needs 1 approval from a Publisher", "blog posts auto-approve").

Workflows are configuration, not code: a site defines states and transitions, e.g.
`draft → in_review → approved → published`, which role may perform each transition, and
how many approvals it needs. The core is the degenerate workflow `draft → published`.

## Why

Today the processor reads Drive and publishes. That covers content, not governance:

- **No explicit publish step.** `--watch --publish` ships any edit to the live site within
  about 60 s. A typo, a half-written page or a wrong price goes live as soon as it is typed.
- **No CMS-level permissions.** Whoever can write in the Drive folder can, in effect,
  publish. Drive has no "publish" permission to map onto.
- **No audit trail of CMS actions.** Drive keeps revision history for Docs, but nothing
  records who previewed, approved, published or rolled back, or what the live site
  contained at a given moment.

## Principles

1. **Drive stays the source of truth for content.** We do not copy editing into a database.
2. **The database owns governance, not content:** identities, roles, events, releases.
   This amends the plan's "no database" principle on purpose: an audit trail must be
   append-only and queryable, and neither Drive nor git gives us that for CMS actions.
3. **Build once, promote.** What a publisher approves in preview is byte-for-byte what
   goes live, apart from the preview stamp (`noindex`). Publishing never rebuilds from
   Drive, so edits made after the review cannot slip in. Implemented in feature 010.
4. **Every action is an event.** State is derived from an append-only event log.

## Identity: Google accounts only

Every person in SeedPage is a Google account; there is no separate user store and no
password. The same identity edits in Drive, is named in Drive's revision history, signs
in to approve or publish, and appears in the audit trail. That is what lets a timeline
join "edited by" (from Drive) with "approved by" and "published by" (from SeedPage).

- Subjects of grants and workflow steps are Google accounts or Google Groups, by e-mail.
- Sign-in is Google OAuth (OpenID Connect); the verified e-mail is the actor id.
- Workflow assignment notifies people where they already work: a Drive comment
  assigned to the reviewer (`+email` in the Doc), plus e-mail.
- Workflow state can be made visible inside Drive itself. **Decision:** Drive Labels
  (e.g. a `Status` label: Draft / In review / Approved / Published, shown and filterable
  in the Drive UI) and Drive's native approvals are attractive, but they are Google
  Workspace features. A personal `@gmail.com` Drive does not have them, so they can only
  be an optional adapter, with CMS-held state as the baseline that works everywhere.

## Roles and capabilities

Capabilities are the unit of authorization; roles are named bundles of capabilities.
Code checks capabilities, never role names.

| Capability | Viewer | Author | Editor | Publisher | Admin |
|---|:-:|:-:|:-:|:-:|:-:|
| `content.read` (see draft preview) | x | x | x | x | x |
| `content.edit` (edit Docs in scope) |   | x | x | x | x |
| `content.edit.shared` (templates, fragments, layouts) |   |   | x | x | x |
| `preview.build` |   | x | x | x | x |
| `release.request` (ask for review) |   | x | x | x | x |
| `release.publish` / `release.rollback` |   |   |   | x | x |
| `site.config.edit` |   |   |   |   | x |
| `users.manage` / `audit.read` |   |   |   |   | x |

Scope: a grant is `(user or group, role, site, optional folder path)`, so an Author can
be limited to `/pages/blog/`.

### Relation to Drive permissions

Drive is the *enforcement* layer for editing and SeedPage is the enforcement layer for
everything else:

- Drive `writer` on a folder is what physically allows `content.edit`. SeedPage
  **reconciles** its grants with Drive sharing (a periodic job flags drift, e.g. someone
  shared a folder directly in Drive), and can optionally **apply** grants by sharing folders.
- Publish, rollback, site config and user management exist only in SeedPage, because Drive
  has no equivalent.
- Google Groups are supported as grant subjects so existing Workspace groups can be reused.

**Decision:** should SeedPage apply Drive sharing (single place to manage access, needs a
write scope) or only reconcile and report drift (read-only, access managed in two places)?
Recommendation: start reconcile-only, add apply later.

## Author / preview / publish flow

```
Author edits Docs ──> Preview build (automatic, on change)
                            │  immutable build artifact: build_id, content hash,
                            │  per-file Drive revision IDs, warnings
                            ▼
                 preview.<site> shows build_id  ──> Author: "request review"
                                                          │
                                         Publisher reviews that exact build_id
                                                          │
                                   approve ──> Promote build_id to live (no rebuild)
                                   reject  ──> comment, back to author
Rollback = promote a previous build_id.
```

- **Preview** replaces auto-publish: `watch` keeps rebuilding on every change, but only
  into the preview target (with `noindex`, as `--draft` already does).
- **Release** = a promoted build: `{build_id, site, files' revision IDs, published_by,
  published_at, previous_build_id}`. Builds are kept in an artifact store (a git branch
  per site or object storage), so rollback is instant.
- **Granularity.** **Decision:** whole-site releases (simple, matches static output) or
  per-page releases (more flexible, but needs per-page snapshots of the parsed tree, since
  the Docs API cannot read a Doc at an old revision). Recommendation: whole-site first.
- **Diff on review.** The publisher sees which pages changed versus live, with a link to
  each Doc's revision history.

**Decision:** where do people click "Preview / Request review / Publish"?
- A Google Docs/Drive add-on (sidebar inside the Doc; identity comes from the Google login).
- A small web admin (Google sign-in, release list, diff, audit timeline).
Recommendation: a web admin first (it is also where the timeline lives), add-on later.

### What starts a build

A build reads Drive once and writes static files; visitors never reach Drive. Three
triggers can start it, all calling the same entrypoint (`runOnce` in `src/watch.js`):

| Trigger | How | Trade-off |
|---|---|---|
| Manual (Preview, Publish, Sync) | a button in the authoring surface calls the build service | nothing runs while nobody edits; the author decides when |
| Polling (`watch`) | lists the site folders every 60 s and builds only on change | needs an always-on process; about 10 API requests a minute |
| Drive push (`changes.watch`) | Drive calls a public HTTPS endpoint on change | seconds of latency; channels expire and must be renewed, deliveries can repeat |

Apps Script triggers do not cover this: Sheets has `onEdit`/`onChange`, but Docs has no
edit trigger, so Doc changes only reach us through Drive (push or polling).

Recommendation: manual Preview/Publish buttons for releases, and push (or polling) only
to refresh the preview. Measured on the Senda sample (13 pages): a full build makes 32
API requests, an unchanged incremental build 10. The Drive, Docs and Sheets APIs have no
per-request charge, only per-minute quotas; the tightest is Sheets reads per user (60 per
minute), far above a build's 2 to 6 requests.

## Audit trail and timelines

An append-only `events` table; nothing is updated or deleted.

| Field | Notes |
|---|---|
| `id`, `occurred_at` | server time, UTC |
| `actor` | user id, or `system:<job>` for builds and the watcher |
| `action` | `content.changed`, `build.succeeded`, `build.failed`, `release.requested`, `release.published`, `release.rolled_back`, `grant.added`, `grant.removed`, `drift.detected`, ... |
| `subject_type`, `subject_id` | `page`, `fragment`, `template`, `site`, `build`, `release`, `user`, `grant` |
| `site_id` | |
| `payload` | JSON: revision IDs, diff summary, warnings, previous values |

Timelines are queries over this table: by object (a page's whole life: created, edited by
whom, built, published, unpublished), by user, by site, by release.

**First piece, implemented with the publishing toolbar (feature 006)**: the build service
records every Preview and Publish request, refusals included.
- **Recorded**: who (Google email, or `system` with its trigger), when, site, target, path,
  outcome, duration, pages, number of warnings and the commit it produced.
- **Where**: the records are append-only, per site, in a bucket or local files
  (`history-*.js`).
- **Who reads them**: people who can publish, in the toolbar.
- **Later**: these become `build.*` and `release.*` events in the table above, when the
  governance module exists.

### Hybrid audit: Drive records content, SeedPage records everything else

Neither side alone is enough:

| Event | System of record | How it reaches the timeline |
|---|---|---|
| Doc created, edited, renamed, moved, deleted, shared | Drive (revisions, Drive Activity API) | ingested by the watcher as `content.*` events with revision ID and actor |
| Preview built, review requested, approved, rejected, published, rolled back | CMS | emitted directly |
| Review comments on a rendered page | CMS (see below) | emitted directly |
| Roles, grants, workflow config changes | CMS | emitted directly |
| CMS-native objects that are not Drive files (releases, workflows, review threads) | CMS | emitted directly |

Ingested Drive events keep a link back to the Drive revision, so the timeline never
duplicates content: Drive keeps the text, SeedPage keeps the references and the actions.

## Authoring surfaces

People should be able to switch freely between Drive and SeedPage's own screens; both
operate on the same objects and the same Google identity.

- **Drive (always).** Writing and structural editing stay in Docs and Sheets.
- **Browser extension (EDS Sidekick style).** A toolbar shown on a Doc and on its
  preview/live page: Preview, Request review, Publish, open the other side. This is the
  model Adobe Edge Delivery Services uses with its Sidekick, and our block-as-table
  authoring is already the same idea.
- **CMS management screens.** Release list and diff, review queue, workflow and role
  config, timelines. They grow with the governance module.

All three call the same release and review services; none has logic of its own.

### Review comments on the preview

A reviewer annotates the rendered preview (select a block or text, comment, tag a
person). Proposed model:

- SeedPage stores the thread anchored to the stable block identity (Doc file ID + block
  index + quoted text), which survives re-renders.
- It is mirrored to the source Doc as a Drive comment so the author sees it where they
  edit, and replies sync back.
- **Decision / to verify:** comments created through the Drive API on Google Docs are
  not anchored to a text range (they appear as whole-document comments with the quoted
  text), and whether a `+email` mention in an API comment creates an assignment needs a
  spike. If mirroring proves too lossy, SeedPage thread stays primary and the Drive comment
  becomes a notification with a link.

## Storage

**Decision:** which database. Requirements: append-only events, simple relational
queries, cheap to run for a few sites, backups.
Recommendation: PostgreSQL (managed, e.g. Neon/Supabase/Cloud SQL), behind a
`governance-store` adapter so the core stays testable with an in-memory fake, like
`FakeDrive` today. SQLite is fine for local development behind the same port.

## Suggested phases

Core:

1. **Release model:** the watcher only rebuilds preview; immutable builds; `publish`
   and `rollback` through the release service; release manifest stored next to the build;
   authorization port, event port and publish policy with their core implementations.

Governance module (when a site needs more than one person):

2. **Event store + audit:** Postgres adapter for the event port; ingest Drive changes
   and activity; timelines.
3. **Identity and capabilities:** grants, the real authorization port, reconcile with
   Drive sharing.
4. **Configurable workflows:** states, transitions and approval rules per site, plugged
   into the publish policy.
5. **Admin UI:** sign-in, review and publish, diff, timelines.
