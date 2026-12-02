# Data Model: Core Components

## Component contract (registry entry)

| Field | Type | Meaning |
|---|---|---|
| `name` | slug | block type an editor writes |
| `render(block, ctx)` | function | HTML; ctx `{ t, path, nextId }` |
| `css` | string or `(ctx) => string` | CSS for layer `cms.blocks` |
| `client` | file name, optional | browser script published under `/assets/cms/` |
| `defaults` | list of keys, optional | keys a derived component may default |

## Page summary

```js
{ fileId, path, title, description: string|null, image: imageCell|null, date: 'YYYY-MM-DD'|null }
```

## Teaser block (after parsing and resolution)

```js
{ type: 'teaser', variants, image, pretitle, title, text, actions: [link], href, derived?, defaults? }
```

Empty fields are filled from the summary of the page `actions[0]` targets.

## list-pages block

```js
{ type: 'list-pages', variants, folder, sort: 'path'|'title'|'date', limit: n|null, items: [summary] }
```

## Carousel and tabs

```js
{ type: 'carousel', variants, slides: [teaserContent] }
{ type: 'tabs', variants, panels: [{ label, html }] }
```

## Breadcrumb and toc (filled by resolvers)

```js
{ type: 'breadcrumb', items: [{ text, href|null, current }] }
{ type: 'toc', variants, items: [{ text, id, level }] }
```

## Derived component (theme manifest)

```js
{ name: 'article-teaser', extends: 'teaser', variants: ['featured'], defaults: { action: 'Read more' } }
```

## New warning codes

| Code | Fields |
|---|---|
| `invalid_title_level` | `value` |
| `button_without_link` | `text` |
| `empty_teaser` | — |
| `single_item_container` | `block` (carousel/tabs) |
| `unnamed_item` | `block`, `index` |
| `invalid_list_setting` | `setting`, `value` |
| `empty_toc` | — |

## New visitor texts

`site.carousel.label`, `site.carousel.previous`, `site.carousel.next`,
`site.carousel.pause`, `site.carousel.play`, `site.carousel.slide` ("{n} of {total}"),
`site.carousel.goTo` ("Show slide {n}"), `site.breadcrumb.label`, `site.toc.label`,
`site.tabs.untitled` ("Tab {n}").

## New theme error codes

`unknown_component`, plus `invalid_manifest` details for derived components.
