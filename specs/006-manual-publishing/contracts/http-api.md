# Contract: build service HTTP API (v1)

All requests carry `Authorization: Bearer <Google access token>`. JSON in and out. Errors:
`{ "error": { "code": "<code>" } }` with 401 (`unauthenticated`), 403 (`forbidden`), 404
(`unknown_site`, `unknown_build`), 409 (never: concurrent requests join or queue), 502
(`publish_failed`).

| Method | Path | Body / query | Answer |
|---|---|---|---|
| GET | `/v1/sites` | — | `[{ name, origins, targets: { preview: { url }, live: { url } } }]` (names and public addresses only) |
| GET | `/v1/resolve` | `fileId` or `site` + `path` | Resolution (`data-model.md`) plus the caller's `capability` |
| POST | `/v1/builds` | `{ site, target: "preview"\|"live", path? }` | 202 `{ id, status }` (an existing run's ID when joined) |
| GET | `/v1/builds/:id` | — | Build result |
| GET | `/v1/sites/:site/history` | `limit` (≤ 50) | `[History entry]`, edit capability required |

CORS: only the extension origin and configured site origins (preflight included).
