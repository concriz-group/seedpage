# Implementation Plan: Interface String Internationalization

**Branch**: `001-i18n-interface-strings` | **Date**: 2026-10-09 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/001-i18n-interface-strings/spec.md`

## Summary

Move every user-facing string (visitor UI, editor warnings and report, CLI output) into
per-locale JSON catalogs (`locales/en.json`, `locales/pt-BR.json`), resolved by a pure
`i18n` module that is injected as a translator into render, report and entrypoints.
English is the fallback; plurals and numbers use `Intl`. Site owners override visitor
texts from a `messages` tab. Configuration keywords (`sim`, `de`/`para`) come from the
catalogs through one `config-keywords` module, which also removes today's duplicated
yes-rule. Report formatting moves out of the `output-fs` adapter into a pure `report`
module. Design decisions: [research.md](research.md).

## Technical Context

**Language/Version**: JavaScript, Node.js ≥ 20 (CommonJS); CI on Node 22

**Primary Dependencies**: none new; built-in `Intl` (PluralRules, NumberFormat)

**Storage**: JSON catalogs in `locales/`, bundled with the code

**Testing**: `node:test` + `node:assert`; `npm run test:coverage` gate (90/90, branches ratchet)

**Target Platform**: Node CLI producing static HTML; the search script runs in evergreen browsers

**Project Type**: CLI / static site generator (single project)

**Performance Goals**: no measurable build-time change (translator lookups are map reads)

**Constraints**: no runtime fetch of language data in the browser; offline unit tests;
no new dependency

**Scale/Scope**: 2 locales, ~45 message keys (8 site, ~25 editor incl. 23 warning codes, ~15 cli)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Single responsibility, ports and adapters | `i18n`, `config-keywords`, `report` are pure; translators injected; `formatReport` leaves the `output-fs` adapter | PASS |
| II. One source of truth | one catalog per locale; one yes-rule replaces two diverging regexes; one locale resolver for all audiences | PASS (fixes an existing violation) |
| III. Simplicity | JSON + `Intl`, no i18n library; no per-page locale until multi-language content | PASS |
| IV. Test-first | catalog consistency test; each module test-first; coverage gate unchanged or raised | PASS |
| V. English codebase, multi-locale product | this feature implements the principle | PASS |
| VI. Security by default | override texts escaped; `data-messages` JSON attribute-escaped; env read only in `config` | PASS |
| VII. Environment isolation | no environment-specific values introduced | PASS (N/A) |
| VIII. Drive owns content | overrides live in `site.config` in Drive | PASS |

Post-design re-check: PASS, no violations; Complexity Tracking not needed.

## Project Structure

### Documentation (this feature)

```text
specs/001-i18n-interface-strings/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── locale-catalog.md
│   ├── i18n-module.md
│   └── site-config-and-cli.md
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
locales/
├── en.json                  # new: default + fallback catalog
└── pt-BR.json               # new
src/
├── i18n.js                  # new: catalogs, resolveLocale, createTranslator, overrides
├── i18n.test.js             # new: incl. catalog consistency test
├── config-keywords.js       # new: isYes, column (synonyms from catalogs)
├── config-keywords.test.js  # new
├── report.js                # new: formatReport, summarizeSites, describeWarning (moved)
├── report.test.js           # new
├── config.js                # new: readEnvironment (only env reader)
├── config.test.js           # new
├── render.js                # changed: translator for visitor text, lang from site
├── pipeline.js              # changed: builds translators, overrides, missing_language
├── parse-doc.js             # changed: noindex via isYes
├── publish.js               # changed: redirect columns via column()
├── output-fs.js             # changed: formatReport removed
├── build-site.js, build-all.js, watch.js, preview.js   # changed: --locale, cli.* keys
fixtures/site-fake.js        # changed only if new fixtures are needed (language variants)
```

**Structure Decision**: single project; new pure modules next to existing ones in `src/`,
catalogs at the repository root in `locales/` so they are data, not code.

## Implementation order (for /speckit-tasks)

1. Catalog files + `i18n` core + consistency test (foundation).
2. `config-keywords`, replacing both yes-rules and redirect column lookup (behavior kept).
3. Visitor text in `render` (US1), `missing_language`, `<html lang>` default change.
4. `report` module extraction (pure move, own commit), then editor localization (US2).
5. `messages` overrides (US3).
6. `config` + CLI localization (US4).
7. README and `docs/design/i18n.md` updated to match.

## Complexity Tracking

No constitution violations to justify.
