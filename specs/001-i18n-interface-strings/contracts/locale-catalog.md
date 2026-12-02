# Contract: locale catalog file

Path: `locales/<locale>.json`. Adding a language = adding one file (FR-013, SC-003).

```json
{
  "messages": {
    "site.search.label": "Search the site",
    "site.search.placeholder": "Search the site",
    "site.search.submit": "Search",
    "site.search.results": { "one": "{count} result", "other": "{count} results" },
    "site.search.noResults": "Nothing found for \"{query}\".",
    "site.search.loadError": "Search could not be loaded.",
    "site.video.defaultTitle": "Video",
    "site.embed.defaultTitle": "Embedded content",

    "editor.report.summaryFull": { "one": "Full build: {count} page generated, {skipped} unchanged.", "other": "Full build: {count} pages generated, {skipped} unchanged." },
    "editor.report.noWarnings": "No warnings.",
    "editor.report.fixIn": "fix in: {url}",
    "editor.warning.missing_fragment": "Fragment not found: {fileId}",

    "cli.build.usage": "usage: build-site.js --demo | --root <folderId> [options]",
    "cli.build.failed": "build failed: {error}"
  },
  "keywords": {
    "yes": [],
    "from": [],
    "to": []
  }
}
```

`pt-BR.json` has the same `messages` keys and `"keywords": { "yes": ["sim"], "from": ["de"], "to": ["para"] }`.

Rules enforced by the catalog consistency test:

1. `en.json` exists and every other catalog has exactly its message keys.
2. Each key has the same placeholder set in every catalog and in every plural form.
3. Plural messages contain `other`, only CLDR categories, and the `{count}` placeholder.
4. Every warning code emitted anywhere in `src/` has an `editor.warning.<code>` key.
5. `keywords` only uses the canonical names `yes`, `from`, `to`; values are lowercase.
6. Optional `meta`: `fallbacks` are well-formed tags with no cycles across catalogs;
   `intlLocale` is a well-formed tag.

Optional catalog metadata, for regional or custom locales:

```json
{ "meta": { "fallbacks": ["ca", "es"], "intlLocale": "ca" }, "messages": { }, "keywords": { } }
```

Shipped catalogs must be complete (rule 1). Partial catalogs exist only as test fixtures.

The example lists representative keys; the full key set is fixed during implementation
from the inventory in `research.md`.
