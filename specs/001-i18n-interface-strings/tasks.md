---
description: "Task list for interface string internationalization"
---

# Tasks: Interface String Internationalization

**Input**: Design documents from `specs/001-i18n-interface-strings/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Mandatory (constitution Principle IV, test-first). Every test task is written
first and must fail before its implementation task. Each task ends with
`npm run test:coverage` passing and one atomic commit (single-line English message, no
trailers).

**Organization**: grouped by user story; paths are repository-relative.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: user story from spec.md (US1–US5)

---

## Phase 1: Setup

- [X] T001 Create `locales/en.json` and `locales/pt-BR.json` with the structure
  `{ "messages": {}, "keywords": { "yes": [], "from": [], "to": [] } }` per
  contracts/locale-catalog.md; pt-BR keywords: `"yes": ["sim"], "from": ["de"], "to": ["para"]`

---

## Phase 2: Foundational (blocks every story)

- [X] T002 [P] Write failing tests in src/i18n.test.js for `resolveLocale(requested, available)`:
  normalizes `pt_br`, `PT-BR`, `pt_BR.UTF-8` → `pt-BR`; exact match first; then same base
  language (`pt-PT` → `pt-BR`, `en-GB` → `en`); otherwise `en`; never throws on
  `undefined`, empty or garbage input
- [X] T003 [P] Write failing tests in src/i18n.test.js for `createTranslator({ catalogs, locale, overrides })`:
  `{name}` interpolation; plural object chosen with `Intl.PluralRules(locale)` ("`other` required");
  numeric params formatted with `Intl.NumberFormat(locale)`; key missing in locale falls back
  to `en`; key missing everywhere returns the key itself; overrides win only for `site.*` keys
- [X] T004 Implement `loadCatalogs`, `resolveLocale`, `createTranslator` in src/i18n.js (pure,
  no module-level mutable state) until T002–T003 pass
- [X] T005 Write the catalog consistency test in src/i18n.test.js enforcing
  contracts/locale-catalog.md rules 1–3 and 5: every catalog has exactly the `en` message keys;
  identical placeholder sets per key across catalogs and plural forms; plural messages contain
  `other`, only CLDR categories, and `{count}`; keywords only use `yes`/`from`/`to`, lowercase
- [X] T006 Write a test in src/i18n.test.js enforcing rule 4: every `code: '<x>'` emitted in
  `src/*.js` (non-test files, scanned from source) has `editor.warning.<x>` in `locales/en.json`
  (fails now; turns green in US2)

**Checkpoint**: translator available; consistency test guards every later catalog change.

---

## Phase 2b: Locale tags (added after planning: variant, custom and two-letter locales)

- [X] T037 Write failing tests in src/i18n.test.js for `canonicalizeTag`: `PT` → `pt`, `pt_PT` → `pt-PT`,
  `pt_BR.UTF-8` → `pt-BR`, `sr-latn` → `sr-Latn`, `CA-es-VALENCIA` → `ca-ES-valencia`, `de-CH-1996`,
  `es-x-agro`, `qaa` accepted; malformed (`''`, `C`, `---`, `42`, non-strings) → `null`; manual
  canonicalizer used when `Intl` rejects a well-formed tag
- [X] T038 Rewrite the `resolveLocale` tests in src/i18n.test.js for `{ tag, chain, intlLocale }`:
  truncation (`ca-ES-valencia` with fixture `ca` → chain `ca, en`), declared fallbacks
  (fixture `ca-ES-valencia` with `meta.fallbacks: ["ca"]` → chain `ca-ES-valencia, ca, en`, cycle-safe),
  `pt-BR` with only fixture `pt` → `pt`; `pt` and `pt-PT` with shipped `pt-BR` → `pt-BR`;
  `es` → `en` with tag `es`; malformed → tag `en`; `intlLocale` from meta, else tag if Intl
  supports it, else first supported in chain, else `en`
- [X] T039 Implement `canonicalizeTag` and the new `resolveLocale` in src/i18n.js; make
  `createTranslator` resolve its `locale` through it (texts from `chain`, Intl rules from
  `intlLocale`, `t.locale` = declared canonical tag)
- [X] T040 Extend the catalog consistency test in src/i18n.test.js with contracts rule 6 (meta)
- [X] T041 [US1] Pipeline tests in src/pipeline.test.js: `language: pt` → pt-BR texts and
  `<html lang="pt">`; `language: es` → English texts and `<html lang="es">`; `language:
  ca-ES-valencia` → English texts and `<html lang="ca-ES-valencia">`; with fixture catalog `ca`
  passed to `build({ catalogs })` → Catalan text; with fixture `ca-ES-valencia` (`fallbacks: ["ca"]`)
  missing keys come from `ca`

## Phase 3: User Story 1 — Visitors see the interface in the site's language (P1) 🎯 MVP

**Goal**: all CMS-produced visitor text comes from `site.*` keys in the site's language;
`<html lang>` matches; no declared language → `en` + `missing_language`.

**Independent Test**: build the fake site with `language` `pt-BR` and with `en`; compare
visitor texts and `lang` (quickstart steps 2–4).

### Tests (write first)

- [X] T007 [P] [US1] Failing tests in src/blocks.test.js: search block renders label,
  placeholder and submit from `t` (`site.search.label`, `site.search.placeholder`,
  `site.search.submit`); a placeholder given in the block row still wins; video/embed default
  titles come from `site.video.defaultTitle` / `site.embed.defaultTitle`; all `t` output escaped
  (test with a message containing `"<>&`)
- [X] T008 [P] [US1] Failing tests in src/blocks.test.js: search block carries an attribute-escaped
  `data-messages` JSON with `results` (plural forms), `noResults` (`{query}`), `loadError`
- [X] T009 [P] [US1] Failing tests in src/pipeline.test.js: fake site with `language: en` renders
  English visitor texts and `<html lang="en">`; with `pt-BR` renders Portuguese and
  `<html lang="pt-BR">`; without `language` renders `en` and reports `missing_language`

### Implementation

- [X] T010 [US1] Add `site.search.*`, `site.video.defaultTitle`, `site.embed.defaultTitle` keys
  (en and pt-BR, current Portuguese wording preserved in pt-BR) to locales/en.json and locales/pt-BR.json
- [X] T011 [US1] Make `renderBlock`/`renderPage` in src/render.js take a visitor translator `t`
  and the resolved locale; replace hardcoded strings; `<html lang>` from the resolved locale
- [X] T012 [US1] Rewrite the inline search script in src/render.js to read `data-messages`,
  choose plural with `Intl.PluralRules(document.documentElement.lang)` and format the count
  with `Intl.NumberFormat`
- [X] T013 [US1] In src/pipeline.js resolve the site locale from `config.site.language` via
  `resolveLocale`, emit `missing_language` when absent, build the visitor translator and pass
  it to `renderPage`

**Checkpoint**: US1 independently shippable; demo site output in pt-BR unchanged in wording.

---

## Phase 4: User Story 2 — Editors read warnings and reports in their language (P2)

**Goal**: report and every warning text come from `editor.*` keys in `editor_language`
(default: site `language`); codes unchanged.

**Independent Test**: build with a missing fragment under `editor_language` `pt-BR` and `en`
(quickstart step 5).

### Tests (write first)

- [X] T014 [US2] Move `formatReport` from src/output-fs.js and `summarize` from src/build-all.js
  into a new pure src/report.js (`formatReport`, `summarizeSites`) with their existing tests moved
  to src/report.test.js; no behavior change (pure refactor, own commit)
- [X] T015 [P] [US2] Failing tests in src/report.test.js: `formatReport(report, { t, docUrl })`
  and `summarizeSites(results, { t })` take all text from `editor.report.*`/`cli.*` keys with
  plural counts; `describeWarning(w, t)` renders `editor.warning.<code>` with the warning's
  fields; unknown code prints the code and fields; codes identical in every locale
- [X] T016 [P] [US2] Failing test in src/pipeline.test.js: `editor_language: pt-BR` with
  `language: en` yields Portuguese report text; without `editor_language` the report uses `language`

### Implementation

- [X] T017 [US2] Add `editor.report.*` and one `editor.warning.<code>` per warning code
  (all 20 existing codes plus `missing_language`, `unknown_message_override`,
  `invalid_message_override`) to locales/en.json and locales/pt-BR.json; T006 turns green
- [X] T018 [US2] Implement `describeWarning` and translator-driven formatting in src/report.js
- [X] T019 [US2] Resolve the editor locale in src/pipeline.js (`editor_language` → `language`)
  and expose it on the build result so callers format the report with it; update
  src/build-site.js, src/build-all.js, src/watch.js to use src/report.js

**Checkpoint**: US1 + US2 work independently.

---

## Phase 5: User Story 3 — Site owners override visitor wording (P2)

**Goal**: `messages` tab in `site.config` overrides `site.*` texts, validated.

**Independent Test**: quickstart step 6.

### Tests (write first)

- [X] T020 [P] [US3] Failing tests in src/i18n.test.js for `validateOverrides(rows, catalogs)`:
  known `site.*` key kept; unknown or non-`site.*` key → `unknown_message_override`; text whose
  placeholders differ from the key's (for plurals, the single text must contain `{count}`) →
  `invalid_message_override`; empty rows ignored
- [X] T021 [P] [US3] Failing test in src/pipeline.test.js: `messages` tab with
  `site.search.placeholder = Buscar produtos` changes only that text; an override containing
  `<script>` is escaped in the output

### Implementation

- [X] T022 [US3] Implement `validateOverrides` in src/i18n.js
- [X] T023 [US3] Read the optional `messages` tab in `loadConfig` (src/pipeline.js), validate,
  push warnings, and pass overrides to the visitor translator

---

## Phase 6: User Story 4 — Operators use the CLI in their language (P3)

**Goal**: help, progress and summaries in `--locale` → `LANG` → `en`.

**Independent Test**: quickstart step 7.

### Tests (write first)

- [X] T024 [P] [US4] Failing tests in src/config.test.js: `readEnvironment(env)` returns
  `{ lang }` from `env.LANG` or `null`; does not read anything else
- [X] T025 [P] [US4] Failing tests in src/report.test.js (or a new src/cli-text.test.js if the
  argument parsing is extracted): usage/help text and `cli.build.failed` come from `cli.*` keys;
  `--locale` beats `LANG`; unsupported values fall back to `en`

### Implementation

- [X] T026 [US4] Implement src/config.js (`readEnvironment`), the only reader of `process.env`
- [X] T027 [US4] Add `cli.*` keys to locales/en.json and locales/pt-BR.json
- [X] T028 [US4] Add `--locale` to src/build-site.js and src/build-all.js; localize usage,
  progress, publish and failure lines in src/build-site.js, src/build-all.js, src/watch.js,
  src/preview.js; keep entrypoints thin (argument parsing logic moves into a tested module if
  it grows beyond wiring)

---

## Phase 7: User Story 5 — Config keywords in any shipped language (P3)

**Goal**: `de`/`para` = `from`/`to`; `sim`/`yes`/`true`/`1` = yes; one rule everywhere.

**Independent Test**: quickstart step 8.

### Tests (write first)

- [X] T029 [P] [US5] Failing tests in src/config-keywords.test.js: `isYes` accepts `yes`, `true`,
  `1`, `sim` in any case and surrounding spaces, rejects everything else; `column(row, 'from')`
  reads `from` or `de` (first non-empty); synonyms come from every catalog's `keywords`
- [X] T030 [P] [US5] Failing test in src/publish.test.js: redirects declared with `from`/`to` and
  with `de`/`para` produce identical `_redirects`

### Implementation

- [X] T031 [US5] Implement src/config-keywords.js (`createKeywords(catalogs)`)
- [X] T032 [US5] Replace the yes-regexes in src/pipeline.js (`loadLayout` `required`) and
  src/parse-doc.js (`noindex`) with `isYes`, and the `de`/`para` lookup in src/publish.js with
  `column`; remove the old rules (one source of truth)

---

## Phase 8: Polish

- [X] T033 [P] Update README.md (module table: `i18n`, `config-keywords`, `report`, `config`;
  `output-fs` no longer formats reports; i18n section) and CLAUDE.md project specifics
- [X] T034 [P] Update docs/design/i18n.md to match decisions in research.md (`editor_language`,
  catalog sections, `data-messages`)
- [X] T035 Grep src/ for remaining hardcoded user-facing strings (Portuguese or English) outside
  locales; fix any found (SC-001)
- [X] T036 Run every quickstart.md scenario; raise the branch coverage threshold in package.json
  to the new floor if coverage increased (ratchet)

---

## Dependencies & Execution Order

- Setup (T001) → Foundational (T002–T006) → user stories.
- US1, US3, US4, US5 depend only on Foundational. US3 builds on US1's visitor translator wiring
  (T013). US2's report extraction (T014) is independent; T019 touches entrypoints also touched by
  T028 (US4), so run US2 before US4.
- US5 is independent of all other stories and can run any time after Foundational.
- Polish after all chosen stories.

## Parallel Examples

- Foundational: T002 and T003 (same file, separate `describe` blocks; write together) while T001 lands.
- US1: T007, T008, T009 in parallel; then T010 → T011 → T012, T013.
- US5 entirely in parallel with US1 (different files) once T004 is done.

## Implementation Strategy

1. **MVP**: Setup + Foundational + US1 → visitors see correct language; ship.
2. US5 next (small, removes a duplicated rule), then US2, US3, US4.
3. Each story ends green on `npm run test:coverage` and is committed atomically.
