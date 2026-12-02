# Contract: the CMS's MCP server

Endpoint: `POST http://127.0.0.1:<port>/.cms/mcp`, `Authorization: Bearer <key>`,
`Content-Type: application/json`, one JSON-RPC 2.0 message per request (MCP Streamable
HTTP, JSON answers). A notification is answered `202` with no body; `GET` and `DELETE`
are `405`. Refused: access off or wrong key `401`; a `Host` other than
`127.0.0.1:<port>`/`localhost:<port>` or any `Origin` header `403`.

Methods: `initialize` (protocol version echoed when supported, else the latest; capabilities
`{ tools: {} }`; `serverInfo { name: "google-drive-cms" }`; `instructions`), `ping`,
`tools/list`, `tools/call`. Unknown method `-32601`; bad JSON `-32700`; bad params `-32602`.

## Tools

| Tool | Kind | Arguments | Answer |
|------|------|-----------|--------|
| `list_sites` | read | – | `[{ name, title }]` |
| `get_site` | read | `site` | languages, pages (`address, title, template, language`), untranslated, missing, templates with containers and the components allowed in each, components (fields with kind, repeat, options; variants), fragments, tags, asset folders and asset paths |
| `get_page` | read | `site, address` (a page address, or `fragment:<key>`) | template, properties, containers → components (data-model), layout per component, warnings |
| `create_page` | write | `site, parent, name, template, title?` | `{ address }` |
| `translate_page` | write | `site, address, language` | `{ address }` |
| `insert_component` | write | `site, address, container, index?, type, variants?, fields?, items?, options?` | `{ id }` (inserted with the example, then written with the values given) |
| `update_component` | write | `site, address, id, fields?, items?, options?, variants?` | `{}` (fields not given keep their value) |
| `move_component` | write | `site, address, id, container, index?` | `{}` |
| `set_layout` | write | `site, address, id, spans: { <breakpoint>: 1–12 }` | `{}` |
| `set_properties` | write | `site, address, values: { key: value }` | `{}` |
| `remove_component` | delete | `site, address, id` | `{}` |
| `delete_page` | delete | `site, address` | `{}` (to Drive's trash) |

A tool's answer is one `text` content holding JSON; a refusal is `isError: true` with the
console's message and its code.

## Bridge

`node <repo>/src/mcp-bridge.js` (with `CMS_HOME` as the CMS's): reads JSON-RPC lines on
stdin, posts each to the endpoint with the key from `agents.json` and the port from
`service.json`, writes each answer as a line on stdout. When the CMS is not running or
access is off, it answers each request with an error saying so.
