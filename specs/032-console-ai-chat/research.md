# Research: Talk to an AI in the console

## R1 - Who calls the provider: the local service, with the official SDK

**Decision**: the local service (`npm run cms`) calls Anthropic's Messages API through the
official `@anthropic-ai/sdk` package, streaming. The browser never holds the key: the
console posts the person's message to `/.cms/api/chat` and reads the answer as a stream.

**Rationale**: the key stays in the CMS home (constitution VI); the SDK brings the stream
parser, typed errors (`AuthenticationError`, `.type` `billing_error`, `overloaded_error`),
retries and timeouts, which raw `fetch` would re-implement (constitution: a dependency is
justified by a need the standard library cannot meet simply; SSE + tool-use parsing with
partial JSON is that).

**Alternatives**: raw `fetch` with our own SSE parser (more code to own and get wrong);
calling the API from the browser (puts the key in the page, needs CORS opt-in).

## R2 - Plan, then Apply: write tools are not executable by the model

**Decision**: the model gets the **read** tools of feature 031 (`get_site`, `get_page`,
plus `get_template`) to call freely, and **one** tool to change anything:
`propose_plan({ summary, steps: [{ tool, args, says }] })`, where `tool` is one of the
write tools (031's and the new configuration ones) and `says` is a plain-language line.
The service validates the plan (known tools, arguments against each tool's schema),
stores it with the conversation, and answers the tool call with "shown to the person,
waiting". The turn ends; the panel shows the steps with **Apply** / **Cancel**. On Apply
the service runs the steps in order through the same tool table (`createMcpTools`), each
with its result, and then sends the results to the model as the next user turn so it can
report in words.

**Rationale**: SC-003 (0 writes before Apply) holds by construction - the model has no
write tool to call. One tool table serves MCP and chat (constitution II). Steps that need
an id from an earlier step are avoided because `insert_component` takes the fields
directly and `create_page` answers with the address the model already chose.

**Alternatives**: offer write tools and intercept them (the model believes they ran,
then reasons from results it never got); ask in text and parse "yes" (unreliable).

## R3 - Model and effort

**Decision**: default `claude-opus-5-5` with `output_config.effort: "medium"` and
adaptive thinking (the model's only mode); the AI page lets the person pick
`claude-sonnet-5-5` or `claude-haiku-5-5` to spend less. Prompt caching on the system
prompt and tools (`cache_control` on the last tool and the system block): they are the
same for every turn of a site.

**Rationale**: the most capable model by default (the person decides cost); medium
effort suits editing chat; caching makes follow-ups cheap.

## R4 - Testing a key

**Decision**: **Test** calls the Models API (`models.list`, limit 1) with the pasted
key: free, fast, and distinguishes a wrong key (401 `authentication_error`) from no
connection. Credit problems (402 `billing_error`) show on the first chat request, with
their own message.

## R5 - Where keys and conversations live

**Decision**: `ai.json` in the CMS home's workspace (beside `agents.json`), mode 0600:
`{ provider, model, keys: { anthropic: { key, tested } } }`. Conversations in
`chats/<site>.json` in the same workspace, mode 0600. The API answers the key only as
its last 4 characters. Nothing of either is written to Drive.

## R6 - Streaming to the console

**Decision**: `POST /.cms/api/chat` answers `application/x-ndjson`, one JSON event per
line: `{ type: 'text', text }`, `{ type: 'tool', name }` (reading…),
`{ type: 'plan', plan }`, `{ type: 'usage', input, output, cost }`, `{ type: 'error',
code }`, `{ type: 'done' }`. The console reads it with `fetch` + a stream reader. Same
origin rules as the other author writes.

## R7 - Configuration tools

**Decision**: new tools over existing console operations: `get_template`,
`set_site_settings` (`site-settings`), `save_tag` / `delete_tag` (`tag`, `tag-delete`),
`create_fragment` (`fragments`), `set_template_container` (reads the template's
structure, changes one container node's `policy` or variants, writes it back with
`template-structure`), `set_template_layout` (`template-layout`), `move_page`
(`page-move`). Fragment content is edited like a page (`fragment:<key>` addresses, as in
031). Defining new policies (the `policies` Sheet) has no console operation and stays
out; a container can be pointed at an existing policy.

## R8 - The page the person has open

**Decision**: each chat request carries `{ address }` of the page open in the console
(or none); the service adds it to the user turn as a short context line ("The person has
/en/about/ open"), so "this page" resolves; the system prompt stays cacheable.
