# SeedPage Constitution

## Core Principles

### I. Single Responsibility, Ports and Adapters

- Every module MUST have one reason to change. If describing a module needs "and", it
  MUST be split. The module table in `README.md` is the contract and MUST stay current.
- The core (discovery, parsing, resolution, rendering, styles, cache, search, release
  logic) MUST be pure: no knowledge of Google APIs, the filesystem, the network or the
  clock. I/O lives in adapters at the edges and is injected as a dependency.
- Third-party SDKs (e.g. `googleapis`) MUST be imported only inside their adapter.
- Dependencies MUST be explicit: no hidden globals, singletons or module-level mutable
  state. Time, randomness and I/O are injected.
- Functions MUST NOT mutate their inputs. Units stay small; files are split around 300 lines.
- Entrypoints (CLIs, workflows) MUST stay thin: parse input, wire adapters, call tested code.

Rationale: a pure core is what keeps the system testable offline and lets new authoring
surfaces (Drive, browser extension, CMS screens) and new modules plug in without rewrites.

### II. One Source of Truth

- Every rule (slug generation, URL mapping, block contracts, allowlists, capabilities,
  messages) MUST have exactly one implementation. Duplicated rules MUST be extracted on
  the second occurrence; duplicated code on the third.
- Documentation MUST NOT restate what another document owns; it links to it.

Rationale: duplicated knowledge drifts, and drift in a CMS becomes broken links, wrong
URLs or security gaps.

### III. Simplicity (YAGNI / KISS)

- Build only what the current, specified need requires. No speculative options, flags,
  plugins or abstractions.
- A small explicit function is preferred over a clever generic one. Added complexity MUST
  be justified in the plan's complexity tracking.
- The standard library is preferred. A new dependency MUST be justified by a need that a
  few lines of our own code cannot meet; the lockfile is committed.

### IV. Test-First (NON-NEGOTIABLE)

- Red, green, refactor: every behavior change starts with a failing test; every bug fix
  starts with a test that reproduces it.
- Unit tests MUST be fast, deterministic and offline. Fakes replace adapters; fakes MUST
  mirror the real API including its limitations, and a surprise from the real API is
  first fixed in the fake, with a test.
- Tests live next to the code, use `node:test` + `node:assert`, are named after the
  behavior they prove, and test public behavior rather than private structure.
- Coverage MUST be at least 90% for lines, functions and branches, enforced in CI by
  `npm run test:coverage`. Thresholds below 90 are a ratchet: they only go up, every
  change keeps or raises them, and they MUST NOT be lowered to make a build pass.

### V. English Codebase, Multi-Locale Product

- Identifiers, comments, logs, error messages, test names, commits and new documentation
  MUST be in English. Site content and `docs/plano-cms-drive.md` are exempt.
- The product is multi-locale by default. No user-facing string (visitor UI, editor
  warnings, notifications, CLI output) may be hardcoded: it MUST be a key in
  `locales/<locale>.json`, resolved by the single `i18n` module. English ships out of the
  box and is the fallback; every locale file MUST match the English keys and placeholders.
- Localized content follows `docs/design/i18n.md`.

### VI. Security by Default

- Everything read from Drive or any external service is untrusted input: output MUST be
  escaped, embeds MUST pass an allowlist, raw URLs MUST NOT reach iframes, scripts or
  `href` without scheme validation.
- Long-lived credentials MUST NOT be used where federation or impersonation works
  (Workload Identity Federation in CI, impersonation locally).
- Each job (build, publish, content operations) and each environment MUST use its own
  identity with least-privilege scopes; anything that only reads gets read-only scopes.
- Secrets MUST NOT be stored in the repository, in Drive or in logs. Only the `config`
  module reads secrets and environment variables; logs redact tokens and signed URLs.
- Published sites ship security headers (CSP and companions). Details and the threat
  model live in `docs/design/security.md`.

### VII. Environment Isolation

- Environments (`dev`, `test`, `qa`, `pre`, `prod` or any configured set) MUST be isolated:
  own Drive root, own identities, own secrets, own output target.
- Nothing environment-specific (IDs, URLs, flags) may be hardcoded; it comes from
  `environments/<env>.json` or `site.config`. Non-production output MUST NOT be indexable.
- Content moves between environments only through export/import, which is dry-run by
  default, idempotent, and remaps Drive references (`docs/design/environments.md`).

### VIII. The Site Store Owns Content, the CMS Owns Governance

- The site store (Google Drive, a folder of files or a Git repository,
  `docs/design/storage.md`) is the single source of truth for content; the CMS MUST NOT
  copy editing into a store of its own.
- Publishing is an explicit action. A release promotes an immutable, previewed build;
  publishing MUST NOT rebuild from the store, and rollback promotes a previous build.
- The core serves a single owner with no roles or database. Governance (capabilities,
  workflows, approvals, audit trail) is an optional module plugged in through ports the
  core exposes (authorization, events, publish policy, release service); a site without
  the module behaves exactly like the core.
- Identity is always a Google account or Google Group. Content events come from Drive;
  CMS actions are CMS events (`docs/design/governance.md`).

## Engineering Constraints

- Runtime: Node.js ≥ 20, CommonJS, `node:test`. Output: static HTML, CSS and minimal
  JavaScript (only where a block requires it).
- Content problems never break a build: they become warnings with a link to the Doc to
  fix. Programming and configuration errors fail fast with a clear message.
- Comments exist only for a non-obvious *why* (API quirk, security constraint, deliberate
  trade-off). No commented-out code, no change-log comments, no TODO without an issue.

## Development Workflow and Quality Gates

- Features follow Spec Kit: specify → (clarify) → plan → tasks → implement. Every plan
  includes a Constitution Check against this document.
- Commits are atomic: one logical change, tests included, every commit passes
  `npm run test:coverage`. Refactors, behavior changes and formatting never share a commit.
- Commit messages are a single English line in the imperative mood, at most 72
  characters, no trailing period, no body and no trailers (no `Co-Authored-By` or any
  attribution).
- `main` is always green; work happens on short-lived branches. Secrets and build output
  are never committed.
- Definition of done: tests written first and passing; no duplicated knowledge;
  `README.md` module table current; new design decisions recorded in `docs/design/` with
  the alternatives rejected.

## Governance

- This constitution supersedes any other practice or guideline in the repository.
  `CLAUDE.md` holds runtime guidance (commands, layout, project specifics) and defers to
  this document for rules.
- Amendments are made by a commit that updates this file, states the version bump, and
  updates any dependent guidance in the same change.
- Versioning: MAJOR for removing or redefining a principle, MINOR for a new principle or
  materially expanded guidance, PATCH for clarifications.
- Compliance: every plan's Constitution Check and every review verifies these principles;
  any deviation is recorded and justified in the plan's complexity tracking. Code found
  violating a principle is fixed in its own commit before new work builds on it.

**Version**: 1.1.0 | **Ratified**: 2026-10-09 | **Last Amended**: 2026-12-02
