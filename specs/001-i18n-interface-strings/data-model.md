# Data Model: Interface String Internationalization

## Catalog (one per locale)

| Field | Type | Rules |
|---|---|---|
| `locale` | BCP 47 tag, from the file name (`en`, `pt-BR`) | unique; `en` must exist |
| `messages` | map `key → Message` | keys identical to `en` (FR-011) |
| `keywords` | map `canonical → string[]` | canonical ∈ {`yes`, `from`, `to`}; may be empty in `en` |
| `meta.fallbacks` (optional) | BCP 47 tags | well-formed; no cycles; tried after truncation |
| `meta.intlLocale` (optional) | BCP 47 tag | locale for plural/number rules when the tag is unknown to `Intl` |

Completeness: shipped catalogs (in `locales/`) have exactly the `en` keys. Catalogs built
only in tests to exercise fallbacks may be partial.

## Locale tag

Any well-formed BCP 47 tag: `pt`, `pt-BR`, `sr-Latn`, `ca-ES-valencia`, `de-CH-1996`,
`es-x-agro`, `qaa`. Normalized to canonical casing. Resolution result:
`{ tag, chain, intlLocale }` (see research R3).

## Message

Either a **string** or a **plural object**.

- String: text with zero or more `{name}` placeholders.
- Plural object: `{ "one"?: string, "other": string, "zero"?, "two"?, "few"?, "many"? }`;
  `other` required; all forms share the same placeholder set, which must include `{count}`.
- Placeholder set of a key is identical across all locales (FR-011).

## Message key

`<audience>.<area>.<name>`, lower camel case segments, audience ∈ {`site`, `editor`, `cli`}.

| Audience | Used for | Locale source |
|---|---|---|
| `site.*` | text published on pages | site `language` (overridable via `messages` tab) |
| `editor.*` | warnings, build report | site `editor_language`, default site `language` |
| `cli.*` | help, progress, summaries | `--locale`, `LANG`, `en` |

Warning texts: `editor.warning.<code>` for every warning code, e.g.
`editor.warning.missing_fragment` = `"Fragment not found: {fileId}"`.
The warning code segment keeps its snake_case form so it matches the code verbatim.

## Translator

`t(key, params?) → string`, bound to `{ catalogs, locale, overrides? }`.

Resolution order for a key: override (if `site.*` and valid) → selected locale →
`en` → error in tests / the key itself at runtime with a logged defect.

## Message override (site configuration)

| Field | Rules |
|---|---|
| `key` | must exist and start with `site.`; otherwise ignored + `unknown_message_override` |
| `text` | must use only placeholders the key defines and include all required ones (for plurals, a single text is applied to every form); otherwise ignored + `invalid_message_override` |

Override text is untrusted: escaped on output like any content.

## Site configuration additions (`site.config` sheet)

| Tab | Row/column | Meaning |
|---|---|---|
| `site` | `language` (existing) | site locale; missing → `en` + `missing_language` |
| `site` | `editor_language` (new, optional) | editor locale; default = `language` |
| `messages` (new, optional) | columns `key`, `text` | visitor text overrides |

## New warning codes

| Code | When |
|---|---|
| `missing_language` | site declares no `language` |
| `unknown_message_override` | `messages` tab names a key that does not exist or is not `site.*` |
| `invalid_message_override` | override text has placeholders that differ from the key's |
