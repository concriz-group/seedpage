# Contract: component tables (editor-facing)

| Component | Table |
|---|---|
| `title (2, underline)` | one row: the text |
| `button (primary)` | one row: a link |
| `buttons` | one row: several links (cells or a list) |
| `separator` | no rows |
| `teaser (hero\|featured\|wide)` | rows: an image cell; `pretitle \| …`; `title \| …`; a text cell; link cells. Keyed rows win; a link alone fills the rest from the linked page |
| `carousel (autoplay)` | one row per slide: image \| title and text \| link |
| `tabs` | one row per panel: label \| content |
| `list-pages (cards\|teasers)` | row 1: folder (optional); then `sort \| date`, `limit \| 4` |
| `breadcrumb` | no rows |
| `toc (deep)` | no rows |

Page metadata used by lists and teasers: `title`, `description`, `image` (an image in
`/assets` or a link to one), `published` (YYYY-MM-DD).

Markup convention for every component: root `name` plus `name--variant` and the plain
variant (this release); parts `name__part`; atoms `button`, `button--*`, `title`.
