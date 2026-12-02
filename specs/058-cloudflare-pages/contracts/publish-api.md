# Contracts: publishing to the site's host

## Wizard actions (`wizard-actions.js`)

| Action | Input | Result | Errors |
|---|---|---|---|
| `online(root, say, { host })` | `host`: the site's host, or the other one to switch; omitted = the site's host | `{ name, root, url, host, left? }`; `left`: the old host's address after a switch | `move_first`, `unknown_host`, `cloudflare_token_needed`, the host's error (a first publish with no host goes to GitHub Pages) |
| `cloudflare.connect(token, account?)` | a pasted token; an account id when the token reaches several | `{ account: { id, name } }` or `{ accounts: [{ id, name }] }` (choose one) | `cloudflare_token_invalid`, `cloudflare_permission` |
| `cloudflare.state()` | | `{ connected, account? }` (never the token) | |
| `cloudflare.forget()` | | `{ connected: false }` | |

## Wizard routes (`wizard-routes.js`)

- Job `online`: `{ type: 'online', root, host? }`.
- `POST /api/cloudflare` `{ token, account? }` -> connect; `POST /api/cloudflare/forget` -> forget;
  the state comes in `GET /api/state` as `cloudflare`.

## Author publish routes (`publish-routes.js`)

- `GET /seedpage/api/publish` -> `{ url, host, hosts: ['github-pages', 'cloudflare-pages'], cloudflare: { connected } }`.
- `POST /seedpage/api/publish` body `{ host? }` -> steps, then `{ type: 'done', url, host, left? }`.
- `POST /seedpage/api/cloudflare` and `POST /seedpage/api/cloudflare/forget` as in the wizard, same-origin only.

## Hub list (`hub-routes.js`)

Each site row gains `host`; `url` stays its address.

## Progress steps (`say(code, params)`)

New: `cloudflareProject { project }`, `cloudflareChecking { count }`, `cloudflareUploading { count, total }`
(only missing files), `cloudflareDeploying`, `switched { from, left }`. GitHub steps unchanged.

## Cloudflare adapter (`cloudflare.js`), `createCloudflare({ token, fetch })`

| Method | Call |
|---|---|
| `verify()` | `GET /user/tokens/verify` -> `true` or throws `cloudflare_token_invalid` |
| `accounts()` | `GET /accounts` -> `[{ id, name }]` |
| `project(account, name)` | `GET …/pages/projects/{name}` -> `{ name, subdomain }` or `null` (404) |
| `createProject(account, name)` | `POST …/pages/projects` `{ name, production_branch: 'main' }` -> `{ name, subdomain }` |
| `deploy({ account, project, files })` | upload-token, check-missing, upload buckets, upsert-hashes, deployment -> `{ sent, total, url }` |

Errors carry `status` and a `code` (`cloudflare_token_invalid` on 401, `cloudflare_permission`
on 403, `cloudflare_failed` otherwise). `fixtures/cloudflare-fake.js` serves the same routes in
memory, checks the JWT, and serves a deployed file only when its hash is right.
