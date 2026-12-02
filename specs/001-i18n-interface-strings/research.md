# Research: Interface String Internationalization

All Technical Context unknowns are resolved below. Inventory taken from the code on
2026-10-09: 20 warning codes (structured `{ code, ...params }`, no human text except
`err.message`), 8 visitor strings in `render.js` (search block, search script, default
iframe titles), ~15 operator strings in `build-site`, `build-all`, `watch` and
`output-fs.formatReport`.

## R1. Catalog format

- **Decision**: one JSON file per locale in `locales/<locale>.json` with two top-level
  sections: `messages` (flat dotted keys → string or plural object) and `keywords`
  (configuration words accepted in that language). Placeholders are `{name}`.
- **Rationale**: JSON is loaded natively by Node (no dependency, Principle III), diffs
  cleanly, and flat dotted keys make the consistency test a set comparison.
- **Alternatives rejected**: Java-style `.properties` (needs a parser, no nesting for plural
  forms); ICU MessageFormat via a library (powerful but a dependency we do not need for
  simple placeholders and plurals); gettext `.po` (tooling-heavy for this size).

## R2. Plurals and numbers

- **Decision**: a plural message is an object keyed by CLDR category (`one`, `other`,
  optionally `zero`, `two`, `few`, `many`); the category is chosen with
  `Intl.PluralRules(locale)` and numeric placeholders are formatted with
  `Intl.NumberFormat(locale)`. `other` is mandatory in every plural message.
- **Rationale**: built into Node and every current browser; correct for any language added
  later without code changes.
- **Alternatives rejected**: `"result(s)"` style strings (wrong in most languages);
  hand-written plural functions per language (duplicates CLDR).

## R3. Locale tags and resolution (revised)

- **Decision**: a locale is any well-formed BCP 47 tag. `canonicalizeTag` strips encodings
  (`.UTF-8`, `@...`), turns `_` into `-` and canonicalizes with `Intl.getCanonicalLocales`;
  if Intl rejects a well-formed tag, a small manual canonicalizer applies BCP 47 casing
  (language lower, Script title, REGION upper, variants and extensions lower).
  `resolveLocale(requested, catalogs)` returns `{ tag, chain, intlLocale }`:
  - `tag`: the canonical declared tag (or `en` when missing or malformed), used for
    `<html lang>`;
  - `chain`: catalogs to read texts from, built by RFC 4647 *lookup* (remove the last
    subtag, and a preceding singleton, until a catalog matches), then the matched catalog's
    `meta.fallbacks` (recursively, cycle-safe), then a shipped catalog with the same base
    language if nothing matched, then `en`;
  - `intlLocale`: the catalog's `meta.intlLocale`, else the tag if Intl supports it, else
    the first supported locale in the chain, else `en`.
- **Rationale**: real sites need regional and custom locales (Valencian `ca-ES-valencia`,
  private-use `es-x-agro`) that are not in any shipped list; truncation is the standard
  matching algorithm; explicit fallbacks cover cases truncation cannot (Valencian → Catalan
  → Spanish). Declaring the original tag keeps the page honest for browsers and screen readers.
- **Change from the first version**: the first plan matched "exact, then first catalog with
  the same base language". Truncation now comes first; the same-base rule is kept only as
  the last step before English so `pt-PT` and `pt` still get Brazilian Portuguese when that
  is the only Portuguese shipped.
- **Alternatives rejected**: rejecting tags not in ISO lists (breaks custom locales);
  `Intl.LocaleMatcher` (not shipped in Node); "best fit" matching (non-deterministic across
  runtimes).

## R4. Where translation happens

- **Decision**: the pure `i18n` module returns a translator `t(key, params)` bound to a
  locale and optional overrides. Callers receive the translator as a dependency:
  `renderPage`/`renderBlock` get a visitor translator; report formatting gets an editor
  translator; entrypoints get an operator translator. Escaping stays in `render`.
- **Rationale**: keeps `render`, `report` and the pipeline pure and testable with any
  locale (Principle I); no global "current locale".
- **Alternatives rejected**: a module-level current locale (hidden mutable state, violates
  Principle I); translating inside the pipeline before render (couples pipeline to UI text).

## R5. Warnings and the build report

- **Decision**: warnings stay structured and language-free; each code maps to
  `editor.warning.<code>` with the warning's fields as placeholders. `formatReport` moves
  from `output-fs` (an adapter) into a pure `report` module that takes the editor
  translator. Unknown codes fall back to printing the code and its fields.
- **Rationale**: codes are stable for tooling (FR-010); the move fixes a single-
  responsibility violation in `output-fs` that this feature would otherwise deepen.

## R6. Search script strings in the browser

- **Decision**: the search block emits its client messages as an escaped JSON
  `data-messages` attribute (including the plural forms of the result count); the script
  picks the plural category with `Intl.PluralRules(document.documentElement.lang)`.
- **Rationale**: no runtime fetch (spec edge case), no extra request, one source of truth
  for the strings, and the page language already drives `<html lang>`.
- **Alternatives rejected**: interpolating strings into the script source (escaping
  hazards, duplicates the script per locale); a separate locale JSON fetched at runtime
  (extra request, failure mode).

## R7. Site configuration

- **Decision**: in the `site` tab, the existing `language` row is the site locale; a new
  optional `editor_language` row is the editor locale (snake_case like the existing
  `default_template`). A new optional `messages` tab has two columns, key and text.
- **Rationale**: no new concept for existing sites; consistent naming with the current
  sheet.
- **Note**: the spec's "editorLocale" refers to this `editor_language` setting.

## R8. Configuration keywords

- **Decision**: a `config-keywords` module builds, from the `keywords` section of every
  shipped catalog plus the English canonical words, the accepted synonyms for `yes`,
  `from` and `to`. It exposes `isYes(value)` and `column(row, canonicalName)`. Both
  current regexes (`pipeline.loadLayout` and `parse-doc` metadata) are replaced by
  `isYes`, which accepts `yes`, `true`, `1` and the catalog synonyms (`sim`).
- **Rationale**: today the yes-rule exists twice with different values (`1` accepted only
  in one place), a Principle II violation; one rule fixes both and FR-012.
- **Behavior note**: `required` in layouts will now also accept `1`; it previously did not.
  This is a widening, no existing value changes meaning.

## R9. CLI locale and environment

- **Decision**: `--locale <code>`, else `LANG`, else `en`. `LANG` is read through a minimal
  `config` module (`readEnvironment(env)`), the only reader of environment variables
  (Principle VI). Help, progress, summaries and the `build failed:` prefix are localized;
  `err.message` of programming errors is not.

## R10. Not localized, on purpose

- HTML comments emitted for developers (`<!-- unknown block: x -->`, blocked embed notes):
  diagnostics in markup, never displayed; they stay English.
- The search form action path `/busca/` is a route, not text. Making routes configurable
  is out of scope; recorded as a follow-up.

## R11. Default when no language is declared

- **Decision**: render `en` and emit warning `missing_language`. Previously `pt-BR` was
  assumed. The demo fixture declares `pt-BR`, so its output is unchanged.
