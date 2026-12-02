# Research: Reference Parity Components

## R1. Tags in summaries; list settings

`page-summary` adds `tags`: the metadata `tags` list, each `{ key: slugify(t), label: t }`.
`resolveListPages` gains:
- `tag | x`: keeps pages whose tag keys include `slugify(x)`;
- the `related` variant: the current page's tag keys are compared; the page itself is
  excluded; order by shared count, then date, then path;
- per item, data the renderer needs but that is not resolved: `block.meta = [{ tags,
  date }]`, parallel to `rows`, so links and images keep flowing through `rows`.

## R2. Filter bar

`list-pages (cards, filter)` puts `data-tags="climbing cycling"` on each item and a
`data-filter` hook on the list, with the tag labels in `data-tag-labels` (JSON, escaped).
`filter.client.js`:
- builds a `<div class="list-pages__filter" role="group" aria-label="{Filter}">` of toggle
  buttons ("All" first, then tags alphabetically by label), using `aria-pressed`;
- hides items without the tag;
- announces "{count} results" in a polite live region.

Fake-DOM tests follow the carousel and tabs scripts. The CMS script is registered through
the component's `client` field. Only lists with `filter` load it: `pageAssets` keys
scripts by component, so the filter script gets its own registry entry, `list-filter`,
which the variant marks in `collectBlockTypes`.

## R3. Profiles and authors

- **`profile`**: keyed or kind-classified rows, like the teaser, through a shared
  `fieldsOf(block, keys)` helper extracted from `teaserFields` (constitution II):
  - an image cell is the photo;
  - `name | …`;
  - `roles | …`;
  - link cells are the social links.

  Known hosts map to network names for accessible labels and theme icons (`data-network`).
  With no photo, the initials go in `profile__initials`.
- **`profiles`**: rows of links to fragments. A pipeline step, `resolveProfiles(tree,
  loadTree, byId)` (async, injected loader, like `resolveFragments`), loads each fragment's
  first `profile` block and stores it in `block.profiles`. The fragment IDs become page
  dependencies. Links that are not profile fragments give `not_a_profile`.
- **`author` metadata** (a fragment name or link): the same loader finds the profile.
  - The byline paragraph `<p class="byline">{By name}</p>` is inserted after the first
    `<h1>` of the page's own text, and only when an author resolves.
  - A `page-author` block, placed by templates, renders the author's profile with the
    `bio` variant.
  - An author fragment without a profile gives `author_without_profile`.

## R4. Share

`share` needs the page's full URL and title. The render context grows `page: { url, title
}`: the domain from `site.config` plus the path, and the metadata title. Patterns:

| Network | URL |
|---|---|
| email | `mailto:?subject={title}&body={url}` |
| facebook | `https://www.facebook.com/sharer/sharer.php?u={url}` |
| x | `https://x.com/intent/post?url={url}&text={title}` |
| linkedin | `https://www.linkedin.com/sharing/share-offsite/?url={url}` |
| whatsapp | `https://wa.me/?text={title}%20{url}` |

The default is email, facebook, x, linkedin. A `networks | …` row selects others.
Unknown names give `unknown_share_network`. A missing domain gives `share_without_domain`
and renders nothing.

## R5. Facts, gallery, breadcrumb, page image

- **`facts`**: `<dl class="facts">` with `facts__term` and `facts__value` (rich text).
  One-cell rows give `incomplete_fact`.
- **`carousel (gallery)`**: `prepare` skips `unnamed_item` for this variant. Slides with
  only an image render the teaser media only.
- **`breadcrumb`**: the home item only with the `home` variant, labeled
  `site.breadcrumb.home` or a `home | label` row. The trail renders only with two or more
  items.
- **`page-image`**: filled by a resolver from the current page's summary image, as a
  `rows` image cell (so the image pipeline converts it), with the page title as its
  alternative text. Without an image, nothing renders.

## R6. Dates

`list-pages (dates)` formats `YYYY-MM-DD` with `Intl.DateTimeFormat(t.intlLocale ||
t.locale, { dateStyle: 'medium', timeZone: 'UTC' })`. The translator already exposes its
locale. The output is `<time datetime>`.

## R7. Photos

Topic-matched Lorem Picsum photos by ID (`https://picsum.photos/id/<id>/<w>/<h>`). IDs are
chosen by looking at the photos for each topic. Seeds are no longer used.
