# Contract: `src/i18n.js`, `src/config-keywords.js`, `src/report.js`, `src/config.js`

All four are pure except `config.js`, which only reads the object it is given.

## i18n

```js
loadCatalogs()                         // -> { en: Catalog, 'pt-BR': Catalog } (from locales/)
canonicalizeTag(input)                 // -> 'ca-ES-valencia' | 'pt' | null (malformed)
resolveLocale(requested, catalogs)     // -> { tag, chain, intlLocale } (never throws)
  //    tag: canonical declared tag or 'en'; chain: truncation -> meta.fallbacks ->
  //    same-base shipped catalog -> 'en'; intlLocale for Intl rules
createTranslator({ catalogs, locale, overrides = {} })
  //    locale is the requested tag; t.locale is the canonical declared tag (for <html lang>)
  // -> t(key, params = {}) -> string
  //    picks plural form with Intl.PluralRules(locale) when the message is an object
  //    formats numeric params with Intl.NumberFormat(locale)
  //    resolution: override -> locale -> en -> key (runtime) ; tests fail on missing en keys
validateOverrides(overrideRows, catalogs)
  // -> { overrides: {key: text}, warnings: [{code, key}] }
clientMessages(t, keys)                // -> plain object for the search block data attribute
```

## config-keywords

```js
createKeywords(catalogs)               // -> { isYes(value), column(row, canonical) }
  // isYes: case-insensitive, trims; accepts 'yes', 'true', '1' and every catalog synonym
  // column(row, 'from'): value of the first non-empty column named 'from' or a synonym
```

## report

```js
formatReport(report, { t, docUrl })    // moved from output-fs; text from editor.* keys
summarizeSites(results, { t })         // moved from build-all.summarize
describeWarning(warning, t)            // editor.warning.<code> with the warning's fields
```

## config

```js
readEnvironment(env = process.env)     // -> { lang: env.LANG || null }
```

## Call sites (wiring)

| Caller | Translator locale |
|---|---|
| `pipeline.build` → `renderPage` | site `language` + `messages` overrides |
| `report.formatReport` | site `editor_language` → site `language` |
| `build-site`, `build-all`, `watch`, `preview` | `--locale` → `readEnvironment().lang` → `en` |
