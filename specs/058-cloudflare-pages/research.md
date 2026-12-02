# Research: Publish on Cloudflare Pages too

## R1. How SeedPage reaches Cloudflare

**Decision**: an account API token the person makes in Cloudflare's dashboard
(`https://dash.cloudflare.com/profile/api-tokens`, "Create custom token", permission
Account › Cloudflare Pages › Edit, on their one account) and pastes into SeedPage.

**Rationale**: Cloudflare offers no sign-in for third-party apps the way GitHub's device flow
does (Wrangler's `wrangler login` uses Cloudflare's own OAuth client, not open to others).
A custom token with only Pages Edit is the least privilege that can make projects and deploy.

**Check**: `GET /client/v4/user/tokens/verify` says the token is active; `GET /client/v4/accounts`
lists the accounts it reaches (several: the person picks one, once). A token with no Pages
permission fails at `GET /accounts/{id}/pages/projects` (403): reported as `cloudflare_permission`
and not kept.

**Alternatives**: Global API key (all permissions, rejected); Wrangler as a dependency (a large
CLI for four HTTP calls, rejected); Cloudflare's Git integration (needs a repository, which Drive
sites do not have, rejected).

## R2. Sending a build: Direct Upload

**Decision**: the Direct Upload flow Wrangler uses, called over `fetch`:

1. `GET /accounts/{id}/pages/projects/{name}/upload-token` with the API token -> a short-lived JWT.
2. `POST /pages/assets/check-missing` (JWT) `{ hashes }` -> the hashes Cloudflare does not hold.
3. `POST /pages/assets/upload` (JWT) in buckets: `[{ key: hash, value: base64, metadata: { contentType }, base64: true }]`.
4. `POST /pages/assets/upsert-hashes` (JWT) `{ hashes }`: every file of the deployment, sent or not.
5. `POST /accounts/{id}/pages/projects/{name}/deployments` (API token), multipart: `manifest`
   (JSON `{ "/path": hash }`, paths with a leading slash), `branch: main`, and the `_headers`
   and `_redirects` files as form files (they are not assets).

The answer of step 5 carries the deployment's `url` and its `stage` state; the project's
address is `https://{subdomain}` from the project (R4).

**Hash**: BLAKE3 of the file's base64 text followed by its extension without the dot,
first 32 hex characters (Wrangler's `hashFile`). A wrong hash is accepted but served as 404, so
the hash must be exactly this; the first real check compares one file's hash with Wrangler's.

**Only what changed (FR-007)**: check-missing does it; nothing is kept on this computer.

**Buckets**: at most 5000 files and 40 MiB per upload request (Wrangler's values), three tries
per bucket on a 5xx.

## R3. BLAKE3 in Node

**Decision**: `@noble/hashes` 1.8.0 pinned (pure JavaScript, no dependencies, audited, CommonJS
in the 1.x line), only for `blake3`.

**Rationale**: Node's crypto has no BLAKE3 (OpenSSL 3 lacks it). Writing BLAKE3 ourselves is
some 200 lines of cryptographic code to keep correct; a vetted, dependency-free package is the
smaller risk (constitution III, justified in the plan).

**Alternatives**: `blake3` package (native or wasm builds, heavier), own implementation (rejected).

## R4. Project and address

**Decision**: project name = the site's slug (`slugify`, at most 58 characters, lowercase, digits,
hyphens); taken in the account -> `name-2`, `name-3`... (as `freeName` for repositories). A project
SeedPage made is recorded on the site; a name already used that the site does not record is never
published into (FR-006). The address is the project's `subdomain` (`<name>.pages.dev`, or a
suffix Cloudflare adds when the subdomain is taken elsewhere), read back after creating.

A recorded project deleted on Cloudflare by hand (404): the publish makes it again under the same
name and says so (`cloudflareProjectAgain`), so the address stays.

## R5. One host per site, and switching

**Facts**: a GitHub Pages project site lives under `/<repo>/`; a Cloudflare project at the root.
The site's `domain` setting gives its base path, canonical links, sitemap and share images.

**Decision**: a site has one host. A publish on Cloudflare follows the same steps as on GitHub
today: project made (first time), its address written as the site's `domain`, the site built with
that address, the build sent. Switching host is a publish on the new host: when it succeeds, the
site's host and address become the new ones; when it fails, the site stays as it was (its `domain`
written back to the old address). The old copy is left online; the person is told where it is.

**Alternatives**: publishing to both hosts (rejected by the owner: one host per site); deleting the
old copy on switch (destructive and outside SeedPage's own data, rejected; the person removes it).

## R6. Free plan limits (FR-011)

Checked before sending, from the built files:

| Limit | Value | Message |
|---|---|---|
| files per deployment | 20,000 | `cloudflare_too_many_files { count, max }` |
| size of one file | 25 MiB | `cloudflare_file_too_big { path, max }` |
| `_headers` rules | 100 | warning `cloudflare_headers_rules { count, max }` |
| `_headers` line length | 2,000 characters | warning `cloudflare_headers_line { max }` |

A file over a limit stops the publish before anything is sent.

## R8. The token on this computer

**Decision**: `cloudflare.json` beside `github.json` in SeedPage's home (`local-secrets`, mode 0600):
`{ token, account: { id, name } }`. Never sent to the browser after it was pasted; forgetting empties
the file. A 401 or 403 from Cloudflare on a kept token empties it and asks again (`cloudflare_token_needed`),
the site's host kept.
