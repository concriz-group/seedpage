# Data Model: Reference Parity Components

## Summary (extended)

`{ ..., tags: [{ key, label }] }`

## list-pages block (after resolution)

`rows: [[link, description, image?]]`, `meta: [{ tags: [{key,label}], date }]`, settings
`{ folder, sort, limit, tag }`, variants `cards | teasers | filter | related | dates`.

## Profile block

`{ type: 'profile', rows }` → fields `{ photo, name, roles, links: [{ href, text, network }] }`

## Profiles block (after resolution)

`{ type: 'profiles', rows: [[link to fragment]], profiles: [profileBlock] }`

## Page context in render

`{ t, path, nextId, page: { url, title }, author: profileBlock|null }`

## New warnings

| Code | Fields |
|---|---|
| `not_a_profile` | `fileId` |
| `author_without_profile` | `value` |
| `unknown_share_network` | `network` |
| `share_without_domain` | — |
| `incomplete_fact` | `label` |

## New visitor texts

`site.share.label`, `site.share.email`, `site.share.facebook`, `site.share.x`,
`site.share.linkedin`, `site.share.whatsapp`, `site.byline` ("By {name}"),
`site.breadcrumb.home`, `site.filter.label`, `site.filter.all`, `site.filter.results`
(plural).
