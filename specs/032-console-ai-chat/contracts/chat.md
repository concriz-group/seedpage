# Contract: the console's AI chat API

All routes are on the author address, with the same Origin rule and entry cookie as the
other `/.cms/api/*` writes. Bodies are JSON.

## `GET /.cms/api/ai`

`{ provider, model, models: [{ id, label }], key: { last4, tested } | null, providers: [{ id, label, keyPage, cost }] }`

## `POST /.cms/api/ai`

| action | body | answer |
|--------|------|--------|
| `save_key` | `{ provider, key }` | tests it first; `{ ok: true, ...state }` or `{ ok: false, code }` (`bad_key`, `no_connection`, `failed`) |
| `test` | `{}` | tests the saved key, same answer |
| `remove_key` | `{ provider }` | state |
| `model` | `{ model }` | state; 400 for a model not offered |

## `GET /.cms/api/chat?site=<name>`

The conversation as shown: `{ shown, plans, usage, cost }`.

## `POST /.cms/api/chat`

Body `{ site, message, address }` (address: the page open in the console, optional).
Answer `application/x-ndjson`, one event per line:

| event | fields |
|-------|--------|
| `text` | `text` - a piece of the AI's answer |
| `reading` | `tool`, `args` - the AI reads the site (shown as "reading …") |
| `plan` | `plan` - `{ id, summary, steps: [{ tool, args, says }], state: 'proposed' }` |
| `usage` | `input`, `output`, `cost` (USD, rough) |
| `error` | `code`: `no_key`, `bad_key`, `no_credit`, `busy`, `no_connection`, `refused`, `failed` |
| `done` | - |

## `POST /.cms/api/chat/plan`

Body `{ site, id, action: 'apply' | 'cancel' }`. `apply` runs the steps in order and
streams like `/.cms/api/chat`: `{ type: 'step', index, ok, error?, pages? }` per step,
then the AI's report as `text`, then `done`. A plan not in state `proposed`, or not the
latest, answers 409 `stale_plan`.

## `DELETE /.cms/api/chat?site=<name>`

New conversation: 204.

## Tools offered to the model

Read (run when the model calls them): `get_site`, `get_page`, `get_template`.
Plan: `propose_plan({ summary, steps: [{ tool, args, says }] })`, `tool` ∈ the write
tools: `create_page`, `translate_page`, `move_page`, `insert_component`,
`update_component`, `move_component`, `set_layout`, `set_properties`,
`remove_component`, `delete_page`, `set_site_settings`, `save_tag`, `delete_tag`,
`create_fragment`, `set_template_container`, `set_template_layout`. Each step's `args`
is checked against that tool's input schema before the plan is shown; an invalid plan is
answered to the model as an error so it corrects it.
