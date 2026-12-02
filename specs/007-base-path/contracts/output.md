# Contract: output with a base path `/b`

| Source | Without base | With base `/b` |
|---|---|---|
| `<a href="/magazine/">` | unchanged | `href="/b/magazine/"` |
| `<img src="/assets/img/x-800.webp" srcset="/assets/img/x-400.webp 400w, …">` | unchanged | every candidate prefixed |
| `<link rel="stylesheet" href="/assets/theme/senda/css/base-h.css" integrity=…>` | unchanged | `href` prefixed, integrity unchanged |
| theme CSS `url(...)` | relative to the stylesheet | same bytes |
| `<form action="/busca/">`, `data-index="/search-index.json"` | unchanged | prefixed |
| `<a href="https://…">`, `#top`, `mailto:`, `//cdn` | unchanged | unchanged |
| `search-index.json` entries `path` | unchanged | prefixed |
| `_redirects` `/trips /adventures/ 301` | unchanged | `/b/trips /b/adventures/ 301` |
| canonical, share, sitemap `<loc>` | `domain + path` | `domain` already ends with `/b` |
