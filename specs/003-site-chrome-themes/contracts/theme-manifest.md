# Contract: theme folder and manifest

```
themes/<name>/
  theme.json
  css/…  js/…  fonts/…  images/…
  LICENSE / OFL.txt (when assets carry their own license)
```

```json
{
  "name": "senda",
  "version": "1.0.0",
  "extends": "base",
  "tokens": { "color-fg": "#202020", "color-primary": "#202020", "color-accent": "#ffea00" },
  "options": { "header": ["sticky", "static"] },
  "defaults": { "header": "sticky" },
  "navCollapse": "lg",
  "fonts": [
    { "id": "source-sans-400", "src": "fonts/source-sans-3-latin-400-normal.woff2", "preload": true },
    { "id": "asar-400", "src": "fonts/asar-latin-400-normal.woff2", "preload": true }
  ],
  "styles": [
    { "id": "base", "src": "css/base.css" },
    { "id": "chrome", "src": "css/chrome.css" },
    { "id": "article", "src": "css/article.css", "templates": ["article"] },
    { "id": "cards", "src": "css/blocks/cards.css", "blocks": ["cards", "list-pages"] },
    { "id": "print", "src": "css/print.css", "media": "print" }
  ],
  "scripts": []
}
```

Validation (fail fast, `ThemeError`): unknown theme, invalid JSON or field types, missing
files, paths escaping the theme folder, external or absolute references (in the manifest or
in CSS `url()`), `@import` in CSS, duplicate ids, unknown block names, `extends` cycles,
defaults outside the allowed values.

Published as `/assets/theme/<name>/<dir>/<stem>-<hash10>.<ext>`, with integrity
`sha256-…`. CSS is wrapped in `@layer theme.base | theme.templates | theme.blocks` by
scope; optional entries go to `theme.base`.
