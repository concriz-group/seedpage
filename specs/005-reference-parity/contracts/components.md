# Contract: new component tables

| Component | Table |
|---|---|
| `list-pages (cards, filter)` | folder; optional `tag \| x`, `sort`, `limit` |
| `list-pages (related)` | optional `limit`; lists by the current page's tags |
| `list-pages (dates)` | as today; items show their date |
| `profile` | photo cell; `name \| …`; `roles \| …`; link cells (social) |
| `profiles` | one row per person: a link to a fragment holding a `profile` |
| `page-author` | no rows; renders the page's `author` profile (bio) |
| `share` | optional `networks \| email, facebook, x, linkedin, whatsapp` |
| `facts` | one row per fact: label \| value |
| `carousel (gallery)` | one image per row |
| `breadcrumb (home)` | optional `home \| label` |
| `page-image` | no rows; the page's metadata `image` |

Page metadata: `tags` (comma list), `author` (fragment name or link), `image`, `published`.
