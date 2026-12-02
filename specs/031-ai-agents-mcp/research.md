# Research: AI agents edit the site through MCP

## R1. Transport: an HTTP endpoint on the running service, a stdio bridge in front of it

- **Decision**: the local service answers MCP's Streamable HTTP transport at
  `http://127.0.0.1:<port>/.cms/mcp`, JSON responses only (no server-sent events: every
  tool answers once). A small stdio command, `node <repo>/src/mcp-bridge.js`, relays an
  agent's stdin/stdout messages to that endpoint; it finds the port and the key in the CMS
  home, so its configuration never changes when the port does.
- **Rationale**: the tools must run inside the running service, which holds the Google
  sign-in, the site cache the console reads and the preview rebuild after a change; a
  second process with its own sign-in would not show changes in the console. Every agent
  named supports a local command (stdio); Claude Code, Codex, Gemini CLI and Antigravity
  also take an HTTP address with a header. Claude Desktop's own configuration file takes
  only commands, so the bridge is required for it anyway.
- **Alternatives rejected**: the official MCP SDK (a dependency for JSON-RPC over one
  POST route, a few dozen lines of our own; constitution III); `npx mcp-remote` as the
  bridge (a third-party package downloaded at run time); `author.localhost` as the address
  (`*.localhost` does not resolve everywhere, Windows in particular; agents run outside
  the browser); SSE streaming (no tool needs progress yet).

## R2. Access: off by default, its own key, this computer only

- **Decision**: agent access is stored in the CMS home (`<SeedPage home>/workspace/agents.json`:
  `{ on, key }`), off until the person turns it on in the console. Requests need
  `Authorization: Bearer <key>`, a `Host` of `127.0.0.1:<port>` or `localhost:<port>`, and
  no `Origin` from another site (a browser page cannot call it: DNS rebinding and
  cross-site requests are refused). The service listens on this computer only already.
  A new key replaces the old one at once. The service writes its current port to
  `<SeedPage home>/workspace/service.json` when it starts, for the bridge.
- **Rationale**: the key is what stands between any local program and the person's
  Drive; separate from the browser keys so turning agents off never logs the browser out.
- **Alternatives rejected**: OAuth for MCP (meant for remote servers; a local single-user
  service gains nothing); no key at all on localhost (any local process or a rebinding
  page could write to Drive).

## R3. One set of operations: the console's

- **Decision**: `author-routes.js` exposes its site cache and its READS/WRITES as
  `operations: { read(site, name, query), write(site, name, body) }`, with the same
  validation, cache invalidation and preview rebuild the console's API has. The MCP tools
  (`src/mcp-tools.js`) are a table: tool name, description, input schema, read/write/delete,
  and the operation it calls with its arguments mapped.
- **Rationale**: constitution II: a policy or name check exists once; SC-003 holds by
  construction.
- **Alternatives rejected**: calling `author-write.js` from the MCP module directly (a
  second cache, no preview rebuild, the console not told).

## R4. Components as fields, not table rows

- **Decision**: a component reaches the agent as `{ id, type, variants, fields: { name:
  value }, items: [ { name: value } ], options: { name: value } }`, built with the same
  rules the editor uses (`author/model.js` `contentOf`, written back with `rowsOf`). A text
  value is a string (paragraphs separated by a blank line, `**bold**`, `[text](url)`,
  `## heading`, `- item`), a link `{ text, href }`, an image `{ asset: "<asset path>" }`
  or an address. `get_site` gives each component's fields with their kind and whether
  they repeat.
- **Rationale**: agents write good text and small structures, and badly the Doc's table
  rows; the editor's own conversion keeps one rule for both.
- **Alternatives rejected**: rows as the API takes them (agents mis-place cells); HTML
  values (more to escape and validate).

## R5. Errors in words the agent can act on

- **Decision**: a refused operation returns an MCP tool error (`isError: true`) whose text
  is the console's message for its code (`author.error.<code>`, English catalog) plus the
  code; a CMS failure says it failed and why. Signed out: "sign in again in the CMS".
- **Rationale**: the agent decides what to do next from the text.

## R6. Instructions given to the agent

- **Decision**: the `initialize` answer carries instructions (from the English catalog):
  what the CMS is; read the site and the page first; use only components the policy
  allows there; propose a plan and wait for agreement before any write; never delete
  unless asked; translations are made with `translate_page` then edited; components,
  themes and code are changed in the site's repository, not here; report the addresses
  changed. Tools carry MCP annotations `readOnlyHint` / `destructiveHint`.

## R7. Where the AI page lives

- **Decision**: an **AI** entry at the end of the console's side menu (each site's
  console), reading and changing agent access through `GET/POST /.cms/api/agents` on the
  author address (same origin rule as the other writes). Access covers every site of
  this CMS; tools take the site's name (`list_sites` gives them).
- **Rationale**: the owner asked for it in the side menu; per-site keys would mean one
  agent configuration per site for the same person.
