# Implementation Plan: AI agents edit the site through MCP

**Branch**: `redesign/core-model` | **Date**: 2026-11-19 | **Spec**: [spec.md](spec.md)

## Summary

The local service answers MCP at `http://127.0.0.1:<port>/.cms/mcp` (JSON-RPC over one POST
route, our own code), behind a key the person turns on in a new **AI** page of the
console. Its tools are a table over the console's own read and write operations, which
`author-routes.js` exposes; components travel as named fields converted with the editor's
rules. A stdio bridge lets Claude Desktop (and any agent preferring a command) connect
without knowing the port. Decisions in [research.md](research.md); tools and wire format
in [contracts/mcp.md](contracts/mcp.md).

## Technical Context

**Language/Version**: Node.js ≥ 20, CommonJS; the author interface in plain browser JavaScript
**Primary Dependencies**: none new (no MCP SDK; research R1)
**Storage**: `agents.json` and `service.json` in the CMS home's workspace (data-model.md)
**Testing**: `node:test`, the FakeDrive demo site for the tools, an in-memory request for the routes
**Target Platform**: the CMS on the person's computer (`npm run cms`), macOS, Windows, Linux
**Project Type**: local web service + browser interface
**Performance Goals**: a tool answers as fast as the console's same operation
**Constraints**: this computer only; access off by default; no code or theme changes
**Scale/Scope**: 12 tools; sites of hundreds of pages and fragments (outline lists, details per page)

## Constitution Check

| Principle | Check |
|-----------|-------|
| I. SRP, ports and adapters | `mcp-protocol.js` (JSON-RPC/MCP messages, pure), `mcp-tools.js` (tool table, pure over injected operations), `mcp-components.js` (component ⇄ fields, pure), `agent-access.js` (the access file, adapter), `mcp-routes.js` (HTTP checks), `mcp-bridge.js` (thin entrypoint) |
| II. One source of truth | tools call the console's operations (`author-routes` `operations`); values use `author/model.js`; messages from the catalogs |
| III. Simplicity | no SDK, no SSE, no per-site keys, no OAuth; 12 tools mapped 1:1 to existing operations |
| IV. Test-first | each module above test-first; coverage gate kept |
| V. English code, locales | tool descriptions, instructions, errors and the AI page in `locales/*.json` |
| VI. Security | key + Host + Origin checks; the key in the CMS home, never in Drive, logs or the repository; values pass the same escaping as the console's |
| VII. Environments | unchanged: local CMS only |
| VIII. Drive owns content | tools write Drive through the console's operations only; no copy elsewhere |

Result: passes; nothing in Complexity Tracking.

## Project Structure

```text
specs/031-ai-agents-mcp/   plan.md research.md data-model.md quickstart.md contracts/mcp.md tasks.md
src/
├── mcp-protocol.js        JSON-RPC 2.0 + MCP methods (initialize, ping, tools/list, tools/call)
├── mcp-tools.js           the tool table over { read, write } operations
├── mcp-components.js      a parsed component ⇄ { fields, items, options }
├── mcp-routes.js          POST /.cms/mcp: Host, Origin, key; GET/POST /.cms/api/agents is author-routes'
├── agent-access.js        agents.json (on, key, new key) and service.json (port)
├── mcp-bridge.js          stdio ⇄ HTTP entrypoint
├── author-routes.js       + operations { read, write }, + /.cms/api/agents
├── serve.js               routes /.cms/mcp on 127.0.0.1/localhost before the site addresses
└── local-service.js / cms.js   access store wired; port written at start
author/
├── index.html, console.js, api.js, icons.js, author.css   the AI section
locales/en.json, pt-BR.json
```

**Structure Decision**: the existing single project; new modules beside the author
routes they reuse.
