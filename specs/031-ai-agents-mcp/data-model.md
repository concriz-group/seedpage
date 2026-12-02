# Data model: AI agents through MCP

## Agent access (`<SeedPage home>/workspace/agents.json`, this computer only)

| Field | Meaning |
|-------|---------|
| `on`  | whether agents may connect; `false` when the file is missing |
| `key` | 32 random hex characters; made when access is first turned on, replaced by "new key" |

Transitions: off → on (a key is made if there is none) · on → off (the key is kept, refused
while off) · new key (on or off: the old key is refused from then on).

## Service address (`<SeedPage home>/workspace/service.json`)

| Field | Meaning |
|-------|---------|
| `port` | the port the running service listens on; written at start, read by the bridge |

## Tool (in `src/mcp-tools.js`)

| Field | Meaning |
|-------|---------|
| `name` | snake_case, e.g. `insert_component` |
| `description` | from the English catalog (`mcp.tool.<name>`) |
| `inputSchema` | JSON Schema of its arguments; `site` in every tool but `list_sites` |
| `kind` | `read`, `write` or `delete` (→ `readOnlyHint`, `destructiveHint`) |
| `run(ops, args)` | the console operation it calls (`ops.read` / `ops.write`) and the answer it gives |

## Component as the agent sees it

`{ id, type, variants: [string], fields: { name: value }, items: [{ name: value }],
options: { name: value } }` — values per research R4; converted from and to the Doc's
rows by `author/model.js` (`contentOf`, `rowsOf`).
