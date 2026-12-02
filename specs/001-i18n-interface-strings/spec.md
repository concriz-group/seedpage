# Feature Specification: Interface String Internationalization (i18n Foundation)

**Feature Branch**: `001-i18n-interface-strings`

**Created**: 2026-10-09

**Status**: Draft

**Input**: User description: "Internationalization of interface strings (i18n foundation). Every user-facing string the CMS produces — visitor-facing site UI, editor-facing build warnings and the build report, and CLI output/help — must come from locale message files instead of being hardcoded. English ships out of the box and is the fallback; pt-BR ships as a second locale. Visitor strings use the site's locale, editor strings use the site's editorLocale, CLI uses --locale, then LANG, then en. A site can override any visitor string from a `messages` tab in site.config. Plurals and number formatting are locale-aware. A test enforces that every locale file has exactly the English keys and placeholders. Editor-entered config keywords in Portuguese must be accepted in any shipped locale. Out of scope: multi-language site content."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Visitors see the site interface in the site's language (Priority: P1)

A site owner declares the site's language in the site configuration. Every piece of text
the CMS itself adds to the published pages (the search form label, placeholder and
button, the result count, the "nothing found" message, the search error message, the
default accessible titles of embedded videos and embeds) appears in that language, and
the page declares that language to browsers and assistive technology.

**Why this priority**: This is what visitors actually see. Today these texts are fixed in
Portuguese, so a site in any other language shows mixed-language pages, and the product
cannot be offered to anyone else.

**Independent Test**: Build the demo site once declared as English and once as Brazilian
Portuguese; every CMS-produced visitor text on the pages matches the declared language and
the page language attribute matches too.

**Acceptance Scenarios**:

1. **Given** a site declared as `en`, **When** it is built, **Then** the search form,
   result messages and default embed titles are in English and pages declare `en`.
2. **Given** a site declared as `pt-BR`, **When** it is built, **Then** the same texts are
   in Brazilian Portuguese and pages declare `pt-BR`.
3. **Given** a search that finds 1 result and one that finds 5, **When** the count is
   shown, **Then** each uses the correct singular or plural form for the site's language.
4. **Given** a site that declares no language, **When** it is built, **Then** English is
   used and a warning tells the editor that no language is declared.

---

### User Story 2 - Editors read build warnings and reports in their own language (Priority: P2)

The person editing content in Drive receives the build report and warnings (missing
fragment, broken link, duplicate URL, missing title, image problems, etc.) in the editor
language configured for the site, which may differ from the language of the site itself.

**Why this priority**: Warnings are how editors learn what to fix. A warning they cannot
read is a warning that gets ignored. It ranks below visitors because it affects a
smaller audience.

**Independent Test**: Build a site with known content problems with the editor language
set to `pt-BR`, then `en`; every warning and the report summary appear in the chosen
language while the warning codes stay the same.

**Acceptance Scenarios**:

1. **Given** a site whose editor language is `pt-BR` and a page linking to a missing
   fragment, **When** it is built, **Then** the warning text is in Brazilian Portuguese
   and still links to the Doc to fix.
2. **Given** no editor language configured, **When** a site is built, **Then** the editor
   language defaults to the site's language.
3. **Given** any warning, **When** it is reported, **Then** its stable code (e.g.
   `missing_fragment`) is identical regardless of language, so tooling can rely on it.

---

### User Story 3 - Site owners adjust wording without a code change (Priority: P2)

The site owner wants a different wording for a visitor-facing text, for example
"Search products" instead of "Search the site". They add an entry to a `messages` tab in
the site configuration, and the next build uses it.

**Why this priority**: Wording is content. Requiring a developer to change a placeholder
or button text contradicts the purpose of a CMS.

**Independent Test**: Add an override for the search placeholder in the site
configuration, build, and verify only that text changes.

**Acceptance Scenarios**:

1. **Given** an override for a known visitor text, **When** the site is built, **Then** the
   override is used in place of the shipped text.
2. **Given** an override for an unknown key, **When** the site is built, **Then** it is
   ignored and a warning names the unknown key.
3. **Given** an override that drops a required placeholder (e.g. the result count),
   **When** the site is built, **Then** the shipped text is used and a warning explains why.

---

### User Story 4 - Operators use the command line in their language (Priority: P3)

Someone running the build commands sees the help text, progress and summary in the
language they chose with an explicit option, otherwise in the language of their system,
otherwise in English.

**Why this priority**: Fewer people run the command line than read the site or the
warnings, and English is acceptable for them meanwhile.

**Independent Test**: Run the help and a demo build with the explicit language option,
with only the system language set, and with neither; check the language of the output.

**Acceptance Scenarios**:

1. **Given** the explicit option `pt-BR`, **When** the help is shown, **Then** it is in
   Brazilian Portuguese regardless of the system language.
2. **Given** no option and a system language of Brazilian Portuguese, **When** a build runs,
   **Then** the output is in Brazilian Portuguese.
3. **Given** an unsupported language (option or system), **When** a command runs,
   **Then** English is used.

---

### User Story 5 - Configuration keywords work in any shipped language (Priority: P3)

Editors fill configuration sheets with words in their own language: redirect columns
named "de"/"para" or "from"/"to", flags written as "sim" or "yes". All shipped languages
are accepted, and existing sites keep working unchanged.

**Why this priority**: Prevents a silent behavior change for the first site and keeps
the configuration approachable for editors of other languages.

**Independent Test**: Build sites whose configuration uses the Portuguese keywords and the
English ones; both produce the same redirects and flags.

**Acceptance Scenarios**:

1. **Given** redirects declared with "de"/"para" columns, **When** built, **Then** the same
   redirects are produced as with "from"/"to".
2. **Given** a flag written as "sim", "yes" or "true" (any letter case), **When** built,
   **Then** the flag is on; any other value means off.

---

### Edge Cases

- A key exists in English but not in the selected language: the English text is used and
  the gap is caught by the locale consistency test before release.
- A key is missing in English: this is a defect and the test suite fails.
- A locale file has an extra key, or a translation drops or renames a placeholder: the
  locale consistency test fails.
- Any well-formed BCP 47 tag is a valid site or editor language, including two-letter
  language-only tags (`pt`, `es`), regional variants (`pt-PT`, `en-GB`), scripts
  (`sr-Latn`), variant subtags (`ca-ES-valencia`, `de-CH-1996`) and private-use or custom
  locales (`es-x-agro`, `qaa`). A tag is never rejected for not being in an official list.
- Resolution is by progressive truncation (`ca-ES-valencia` → `ca-ES` → `ca`), then the
  catalog's declared fallbacks, then a shipped catalog of the same base language
  (`pt-PT` → `pt-BR`, `pt` → `pt-BR`), then English. Examples: `pt-BR` with only a `pt`
  catalog uses `pt`; `es` with nothing Spanish shipped uses English; `ca-ES-valencia`
  with a `ca` catalog uses Catalan.
- The page always declares the canonical tag the site declared (`<html lang="ca-ES-valencia">`,
  `lang="pt"`, `lang="es"`), even when its texts come from a fallback catalog.
- Language codes differ in case or separator (`pt_br`, `PT-BR`, `PT`, `pt_PT`,
  `pt_BR.UTF-8`): they are normalized to canonical casing (`pt-BR`, `pt`, `pt-PT`).
- A malformed language value falls back to English without failing the build.
- A visitor text contains characters that are special in HTML: it is escaped like any
  other content; overrides from site configuration are untrusted input.
- The search script runs in the visitor's browser: its texts come from the same build-time
  selection, so no language data is fetched at runtime.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST NOT emit any user-facing text (visitor, editor or operator)
  that is not obtained from the message catalog for a stable message key.
- **FR-002**: The system MUST ship complete English and Brazilian Portuguese catalogs.
- **FR-003**: English MUST be the fallback for every key; a key missing from the
  selected language MUST resolve to English.
- **FR-004**: Visitor texts MUST use the site's declared language, and every published page
  MUST declare that same language; with no declared language, English is used and the
  editor is warned.
- **FR-005**: Editor texts (warnings, build report) MUST use the site's editor language,
  defaulting to the site's language.
- **FR-006**: Operator texts MUST use, in order: the explicit language option, the system
  language, English.
- **FR-007**: Messages MUST support named placeholders and language-correct plural forms
  and number formatting.
- **FR-008**: Site owners MUST be able to override any visitor text through a `messages`
  tab in the site configuration; unknown keys and overrides missing required placeholders
  MUST be ignored with a warning.
- **FR-009**: Override texts MUST be treated as untrusted and escaped on output.
- **FR-010**: Warning codes MUST remain stable and language-independent; only their
  human-readable text is localized.
- **FR-011**: The test suite MUST fail when any shipped catalog has missing keys, extra
  keys, or placeholders that differ from English.
- **FR-012**: Configuration keywords MUST be accepted in every shipped language (redirect
  columns `de`/`para` and `from`/`to`; flag values `sim`, `yes`, `true`, case-insensitive)
  and existing configurations MUST behave exactly as before.
- **FR-013**: Adding a new interface language MUST require only adding its catalog (plus
  its configuration keywords), with no other code change.
- **FR-014**: Any well-formed BCP 47 tag (language-only, region, script, variant and
  private-use subtags) MUST be accepted as a site or editor language and normalized to
  canonical casing; malformed values fall back to English without failing.
- **FR-015**: Texts MUST resolve by progressive truncation of the tag, then the catalog's
  declared fallbacks, then a shipped catalog of the same base language, then English.
- **FR-016**: A catalog MAY declare a fallback chain and the locale used for plural and
  number rules, so custom locales (e.g. a regional variant without official data) work.
- **FR-017**: Published pages MUST declare the canonical tag the site declared, not the
  catalog used as fallback.
- **FR-018**: Shipped catalogs MUST be complete (exactly the English keys). Catalogs used
  only in tests to exercise fallbacks may be partial.

### Key Entities

- **Message catalog**: the set of texts for one language, keyed by stable message keys
  grouped by audience (site visitors, editors, operators).
- **Message key**: a stable identifier for one text, with its named placeholders and,
  where needed, plural forms.
- **Site language / editor language**: settings in the site configuration selecting the
  catalog for visitors and for editors.
- **Message override**: a site-level replacement for a visitor text, declared in the site
  configuration.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 0 hardcoded user-facing texts remain: a review of all published pages, warnings,
  reports and command output finds every text traceable to a catalog key.
- **SC-002**: A site built in English and the same site built in Brazilian Portuguese show
  100% of CMS-produced visitor texts in the declared language.
- **SC-003**: Adding a third interface language takes one new catalog file and no change
  to processing logic.
- **SC-004**: A site owner changes a visitor text through the site configuration and sees
  it on the next build, without involving a developer.
- **SC-005**: The existing demo site and its 103 behaviors keep passing, with the same
  redirects, flags and warning codes as before.

## Assumptions

- The site configuration already holds a language setting (`language`), which becomes the
  site's declared language; a new optional `editor_language` setting selects the editor language.
- Today an undeclared language renders as `pt-BR`; after this feature it renders as English
  with a warning. No production site exists yet, and the first site declares `pt-BR`.
- Language selection for visitors is per site, not per page, until multi-language content
  is delivered.
- Operator output includes help, progress and summary lines; low-level stack traces of
  programming errors are not localized.
- Out of scope: multi-language site content (per-language page folders, alternate language
  links, sitemap alternates, language switcher, per-language search index), translation
  tooling, and right-to-left layout.
