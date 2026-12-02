# Tasks: Talk to an AI in the console

**Input**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/chat.md](contracts/chat.md)

Test-first (constitution IV): each task starts with its failing test beside the module.

## Phase 1: Setup

- [x] T001 Add `@anthropic-ai/sdk` to package.json dependencies (research R1)

## Phase 2: Foundational

- [x] T002 [P] AI settings store: missing file → no key, provider `anthropic`, model `claude-opus-5-5`; `saveKey(provider, key, tested)`, `removeKey`, `setModel` (only offered models, else `unknown_model`), `view()` with `last4` and never the key; file mode 0600, in src/ai-settings.js (+ test)
- [x] T003 [P] Anthropic adapter `createAnthropicProvider({ client })`: `test(key)` via models list (401 → `bad_key`, connection → `no_connection`); `turn({ key, model, system, tools, messages, onText })` streams with caching on system and tools, effort medium, returns `{ content, stopReason, usage }`; errors → codes (`bad_key`, `no_credit` for `billing_error`, `busy` for overloaded/rate limit, `no_connection`, `failed`); `cost(model, usage)` rough USD, in src/ai-provider-anthropic.js (+ test with an injected client)
- [x] T004 [P] Chat store: per site `load`, `save`, `clear`; 0600; in src/chat-store.js (+ test)

## Phase 3: User Story 1 - ask, approve, see (P1)

- [x] T005 [US1] Chat loop `createChat({ provider, tools, store, t })`: `send({ site, message, address, key, model, emit })` runs turns, executes read tools (`get_site`, `get_page`, `get_template`), emits `reading`/`text`/`usage`; `propose_plan` validated (known write tool, args against its schema) → stored, `plan` emitted, turn ends; invalid → error result to the model; a new message cancels a waiting plan; `apply({ site, id, emit })` runs steps in order through the tool table, emits `step`, sends results to the model and streams its report; `cancel`; 409 `stale_plan`; in src/ai-chat.js (+ test with a scripted provider over the demo site, asserting no write before apply)
- [x] T006 [US1] System prompt and tool texts (`ai.system`, `ai.tool.propose_plan`) in locales/en.json and pt-BR.json: read first, answer questions without a plan, every change in one plan with plain lines, answer in the person's language, never publish or change code
- [x] T007 [US1] Routes `/.cms/api/ai` (GET, POST actions), `/.cms/api/chat` (GET, POST ndjson, DELETE), `/.cms/api/chat/plan` (POST ndjson), Origin rule, in src/ai-routes.js (+ test); wired from author-routes/serve/local-service with the stores in the CMS home's workspace
- [x] T008 [US1] The console panel author/chat.js: messages, streamed answer, "reading…" lines, plan card with steps and Apply/Cancel, step results, links to changed pages, refresh of the page tree and preview after Apply; author/api.js stream reader; author/index.html, author/console.js (pass the open page), author/author.css; texts in locales (`author.chat.*`)

## Phase 4: User Story 2 - my own key (P1)

- [x] T009 [US2] Setup view in author/chat.js: steps with the provider's key page link and rough cost, key field, Test/Save, plain errors; settings with last 4, Replace, Remove, model choice; texts in locales

## Phase 5: User Story 3 - configure by asking (P2)

- [x] T010 [US3] Configuration tools in src/mcp-tools.js: `get_template`, `set_site_settings`, `save_tag`, `delete_tag` (DELETE), `create_fragment`, `set_template_container` (policy/variants of one container node), `set_template_layout`, `move_page`; descriptions in locales (`mcp.tool.*`) (+ test on the demo site)

## Phase 6: User Story 4 - keep the conversation (P3)

- [x] T011 [US4] The panel reloads the conversation from `GET /.cms/api/chat`; **New conversation**; the conversation kept while moving around the console

## Phase 7: Polish

- [x] T012 The MCP connection (author/agents.js) as a collapsed "For technical people" section under the chat
- [x] T013 README (module table, "AI in the console"), docs/design/security.md (provider keys), CLAUDE.md if commands change
- [x] T014 Run quickstart.md against Senda (needs the owner's key: steps 4-10 by the owner)

## Phase 8: Follow-ups (owner, 2026-11-20: "pode seguir com os proximos passos")

- [x] T015 [P] OpenAI, Gemini and OpenRouter through one chat-completions adapter: the conversation turned into chat messages and the streamed answer back into content blocks; models listed from the key; key errors as codes (Gemini answers a wrong key with 400), in src/ai-provider-openai.js (+ test)
- [x] T016 Settings per provider (key, listed models, chosen model), switching between saved providers, the first version's file still read, in src/ai-settings.js; Anthropic through this computer's `ant auth login` with no key, in src/ai-provider-anthropic.js; routes `use` and per-provider `save_key` (+ tests)
- [x] T017 The console: provider picker with steps per provider, the sign-in option, provider and model in the toolbar, **bold** in answers, no link to a deleted page (author/chat.js, locales)
- [x] T018 A translated page's links to fragments point to the same fragments in its own language when they exist (src/author-write.js translatePage, + test)
- [x] T019 Policies: `savePolicy` writes conf/policies (made when missing), the console API `policy`, the AI tool `save_policy` (+ tests)

## Dependencies

T001 → T003. T002-T004 before T005. T005-T006 before T007 → T008 → T009. T010 any time
after T005. T011-T012 after T008.

## MVP

Phases 1-4: a lay editor sets a key and gets a page made by asking.
