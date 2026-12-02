# Plan: 077 page-not-found page

- `src/not-found.js` (pure): `isNotFound(page)` (local address `/404/`),
  `notFoundSettings(properties)` (noindex and hidden forced), `defaultNotFound({ name,
  language, homes, favicon, t })` -> HTML.
- `src/pipeline.js`: `settingsOf` passes a not-found page's properties through
  `notFoundSettings`, so head, summaries (menus, lists, sitemap) and the search index all
  follow from one place; the main language's not-found page is pushed again as `/404.html`;
  in a full build without one, the default is pushed.
- Texts: `site.not_found.title`, `site.not_found.text`, `site.not_found.home` in every
  `locales/*.json`.
- Starters: `pages/<lang>/404.json` and `page-settings/<lang>/404.json` (description) in
  the ten starters; the starter tests cover them.
- seedpage.uk: `content/pages/<lang>/404.json` in en, pt-BR and es, written in its folder.
