# Quickstart: validating content types

Formats: [contracts/model-and-item-formats.md](contracts/model-and-item-formats.md).

## Automated

```bash
npm test                 # unit and build tests, no network
npm run test:coverage    # the 90% gate
```

The demo site (`fixtures/site-fake.js`) gains the model `event`, the template
`event-detail`, a `listing` template on the page `events`, and three items (one in the
past, one incomplete). Tests to expect green:

| Check | Expected |
|---|---|
| build of the demo | `/events/jazz-festival/` exists, laid out by `event-detail`, hero with cover and title |
| breadcrumb and nav on the detail page | Home › Events › Jazz Festival |
| `list-pages` with `model event`, `start >= today` | two future events, nearest first |
| incomplete item | no page, `item_missing_required` naming it |
| `price` written "cheap" | empty price, `invalid_item_value` |
| `/data/event.json` | the two valid items with typed values |
| sitemap and search index | include the detail pages |
| demo without models | byte-identical output to before (SC-006) |
| two sites, `item_sources` | regional page has `rel=canonical` to the main site and is absent from its sitemap |

## By hand

1. `npm run author:demo`, open the console, **Content › Events › New**, folder `2027`,
   name "Blues Night", fill the form (leave Title empty: saving is refused, naming it).
2. Fill everything, save, open the preview: the detail page under `/events/blues-night/`
   with the template's layout.
3. Open **Events**: the list shows Blues Night in date order.
4. With the advanced options on: **Edit type** on Events, rename a field and remove another;
   saving says how many items it touches, then the items and the template follow. **New type**
   makes one with a channel under a page; its template is told to take it.
5. In a page, a list's dialog: **Chosen by hand**, **Add a page or item**; the item is under
   its parent page. In the template editor: **Content types**, and a locked component's
   **Item fields**.
6. Same on a folder site: `npm run author:demo -- --starter ngo` (Rio Vivo's volunteer days,
   in two languages: an item's Open or Translate per language); with a Drive sign-in, on a
   copy of Senda.
