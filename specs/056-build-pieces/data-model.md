# Data model: Build from precompiled pieces

## Build state (build-state.json, version 2)

Today's fields stay (`files`, `deps`, `summaryDeps`, `summaries`, `pathOf`, `builtAt`). Added:

| Field | Shape | Meaning |
|---|---|---|
| `version` | `2` | a version 1 state is a first build |
| `pages` | `{ pageId: PageRecord }` | what each page's last join used |
| `fragments` | `{ pieceKey: hash }` | fragment pieces rendered, by input key |
| `search` | `{ pageId: entry }` | each page's search entry, for indexes rewritten on any change |
| `blocks` | `{ pageId: [type] }` | component types per page, for the stylesheet |

### PageRecord

| Field | Meaning |
|---|---|
| `content` | `{ containerId: hash }`: the page's content pieces |
| `inputs` | stamps of what its content used: page Doc, settings entry, images, collections, profiles, item refs (today's `deps` minus fragments) |
| `fragments` | `[pieceKey]` the join placed |
| `shown` | hash of the resolved items of each summary block in its content (menus, lists) |
| `template` | template name and its stamp |
| `blocks` | its component types (content and fragments), for its assets bundle |

## Piece

| Field | Meaning |
|---|---|
| `hash` | sha-256 of the HTML: its name in the piece store |
| `html` | rendered at depth 0, ids prefixed with the piece's name |

### Fragment piece key

`fragmentKey = hash(fragment fileId stamp, fragment settings stamp, language, hash of the resolved
summary items it shows, code/theme stamp)`. A fragment holding a page-bound component has no
shared key: it renders per page inside the page's content record.

## Rules

- A page's content is rendered again when any `inputs` stamp changed, or when a summary block in
  it resolves to different items (`shown` differs).
- A fragment piece is rendered again when its key is new; the previous one is kept until no page
  references it.
- A page is joined (written) again when its content hashes, its fragment keys, its template
  stamp or its shell inputs (title, properties, translations, assets) changed.
- Global changes (settings, policies, resources, templates, theme, SeedPage version, base path)
  clear `pages` and `fragments`: a full build, as today.
- After a build, pieces no record references are deleted from the store.

## Page markup changes (published HTML)

- `nav`: no `aria-current` in the HTML; set by `nav.client.js`.
- `language-switcher`: links point to each language's home; `language-switcher.client.js` points
  them to the page's translation from `<html data-translations>`.
- `<html>` gains `data-translations='{"pt-BR":"/pt/sobre/"}'` on multilingual sites.
- Generated ids carry their piece's name (`header-nav-1`).
