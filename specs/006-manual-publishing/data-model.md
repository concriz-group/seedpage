# Data Model: Manual Publishing

## Site entry (multi-site file, extended)

```json
{ "name": "senda", "root": "<folderId>", "origins": ["https://senda.example"],
  "targets": {
    "preview": { "repo": "https://github.com/<org>/senda-site.git", "branch": "preview", "url": "https://preview.senda.example", "noindex": true },
    "live":    { "repo": "https://github.com/<org>/senda-site.git", "branch": "main",    "url": "https://senda.example" } } }
```

## Resolution

`{ site, kind: page|fragment|template|layout|config|asset, fileId, path|null, pageUrls: { preview, live } }`

## Build request

`{ id, site, target: preview|live, requester: { email, kind: editor|system }, path|null, requestedAt }`

## Build result

`{ id, status: queued|running|published|unchanged|failed, startedAt, endedAt, pages, warnings: [{ code, ...fields, fileId }], error: { code }|null, commit|null }`

## History entry

Build request + build result, minus anything secret; refused requests add `{ status: refused, reason: unauthenticated|forbidden|unknown-site }`.

## Capability

From the root folder for the requester: `none` → refused; read → `preview`; edit → `preview` + `live`.

## New texts

`extension.*`: toolbar label, buttons (preview, publish, openPage, openDrive), confirm
publish, states (queued, running, published, unchanged, failed), account (signedInAs,
switch, signIn), errors (unreachable, forbidden, unknownSite), warnings heading, saving hint.
Service error codes: `unauthenticated`, `forbidden`, `unknown_site`, `build_failed`,
`publish_failed`.
