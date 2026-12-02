# Contract: editor-facing configuration and CLI

## `site.config` sheet

`site` tab (key | value rows):

| Key | Required | Example | Effect |
|---|---|---|---|
| `language` | recommended | `pt-BR`, `pt`, `ca-ES-valencia` | any BCP 47 tag; visitor text locale and `<html lang>` (as declared); missing → `en` + warning |
| `editor_language` | no | `pt-BR` | locale of warnings and report; default = `language` |

`messages` tab (optional; header row `key`, `text`):

| key | text |
|---|---|
| `site.search.placeholder` | `Buscar produtos` |

`redirects` tab: header may be `from`/`to` or any shipped synonym (`de`/`para`).

Yes/no cells (`required` in layouts, `noindex` in page metadata): `yes`, `true`, `1` or any
shipped synonym (`sim`), case-insensitive; anything else is no.

## CLI

```
node src/build-site.js [--locale <code>] ...
node src/build-all.js [--locale <code>] <sites.json>
```

Locale: `--locale`, then `LANG`, then `en`. Unsupported values fall back per
`resolveLocale` and never error.
