# Tasks: AI agents edit the site through MCP

**Input**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/mcp.md](contracts/mcp.md)

Test-first (constitution IV): each implementation task starts with its failing test in
the `*.test.js` beside the module.

## Phase 1: Foundational (blocks every story)

- [x] T001 Expose the console's operations as `operations: { read(site, name, query), write(site, name, body) }` from `createAuthorRoutes`, the API using them too (same cache, validation, `changed`), tested in src/author-routes.test.js
- [x] T002 [P] Agent access store: `on` false when the file is missing; `turnOn()` makes a key of 32 random hex characters if there is none; `turnOff()` keeps it; `newKey()` replaces it; `allows(key)` only when on and equal (timing-safe); service port written and read, in src/agent-access.js (+ test)
- [x] T003 [P] JSON-RPC/MCP message handling (initialize with instructions and protocol version, ping, tools/list, tools/call, notifications → no answer, -32700/-32601/-32602) over an injected tool table, in src/mcp-protocol.js (+ test)

## Phase 2: User Story 1 — ask an agent for a change (P1)

**Independent test**: on the demo site, through `mcp-protocol` + `mcp-tools` + the real author operations: list tools, `get_site`, `create_page`, `insert_component` with fields, `update_component`, `get_page` shows them.

- [x] T004 [P] [US1] A parsed component ⇄ `{ id, type, variants, fields, items, options }`, text values as a string with paragraphs, `**bold**`, `[text](url)`, `## heading`, `- item`; links `{ text, href }`; images `{ asset }`, using author/model.js `contentOf`/`rowsOf`, in src/mcp-components.js (+ test)
- [x] T005 [US1] Read tools `list_sites`, `get_site` (outline per contracts/mcp.md, fields per component and allowed components per template container), `get_page` (names unnamed components first, as the editor does), in src/mcp-tools.js (+ test on the demo site)
- [x] T006 [US1] Write tools `create_page`, `insert_component` (insert then write the values given), `update_component` (fields not given keep their value), `move_component`, `set_properties`; refusals as `isError` with the console's message (`author.error.<code>`) and code, in src/mcp-tools.js (+ test)
- [x] T007 [US1] HTTP route `POST /.cms/mcp`: Host `127.0.0.1:<port>` or `localhost:<port>` only, any `Origin` refused (403), Bearer key checked against the access store (401), 202 for notifications, 405 for other methods, in src/mcp-routes.js (+ test)
- [x] T008 [US1] Wire it: serve.js answers `/.cms/mcp` before the site addresses with the author operations and the sites list; local-service.js and cms.js give it the access store under the CMS home's workspace and write the port at start (src/serve.js, src/local-service.js, src/cms.js; tests in src/serve.test.js or src/local-service.test.js)
- [x] T009 [US1] Tool descriptions, instructions and error texts in locales/en.json and locales/pt-BR.json (`mcp.*`)

## Phase 3: User Story 2 — connect an agent from the console (P1)

**Independent test**: the AI page turns access on, shows address, key and per-agent text; New key refuses the old key.

- [x] T010 [US2] `GET/POST /.cms/api/agents` on the author address (state with address and key; actions `on`, `off`, `new_key`; same Origin rule as other writes), in src/author-routes.js (+ test)
- [x] T011 [US2] Per-agent connection texts (Claude Code command, Claude Desktop JSON with the bridge, Codex `config.toml`, Gemini CLI `settings.json`, Antigravity `mcp_config.json`, generic URL + header), pure, in author/model.js `agentSetups(address, key, bridge)` (+ test in src/author-model.test.js)
- [x] T012 [US2] The AI section: side-menu entry, state, Turn on/off, New key, the key hidden with Show/Copy, a tab per agent with Copy, in author/index.html, author/console.js, author/api.js, author/icons.js, author/author.css; texts in locales
- [x] T013 [US2] The stdio bridge: lines in, posted with key and port from the CMS home, answers out; a clear error when the CMS is not running or access is off, in src/mcp-bridge.js (+ test with an injected fetch and files)

## Phase 4: User Story 3 — plan first, undo later (P2)

- [x] T014 [US3] Destructive tools `remove_component`, `delete_page` with `destructiveHint`, every tool's `readOnlyHint`; the instructions say plan first, wait for agreement, never delete unasked, code is out of reach, report addresses, in src/mcp-tools.js (+ test)

## Phase 5: User Story 4 — translate and lay out (P3)

- [x] T015 [US4] `translate_page` and `set_layout` (spans per breakpoint, checked against the site's breakpoints), in src/mcp-tools.js (+ test)

## Phase 6: Polish

- [x] T016 README module table and a section "AI agents (MCP)"; CLAUDE.md commands; docs/design/core-model.md note; docs/design/security.md (the agent key)
- [x] T017 Run quickstart.md against Senda with Claude Code (steps 2–6)

## Dependencies

T001–T003 first. US1 (T004–T009) before US2's bridge test end to end; T010–T012 only need T002.
US3 and US4 extend the tool table after T006.

## MVP

Phases 1–3: an agent connected from the AI page reads the site and makes pages and components.
