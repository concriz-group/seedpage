# Tasks: Content items for AI agents

**Input**: [spec.md](spec.md), [plan.md](plan.md)

**Tests**: test first in the `*.test.js` beside each module; `npm run test:coverage` green.

## Phase 1: User Story 1 - agents read types and items (P1)

- [X] T001 [US1] `itemForAgent` in src/mcp-items.js (values by field name in the agent form of FR-003; a picture of the site as `{ asset }`), tests in src/mcp-items.test.js
- [X] T002 [US1] `get_site` lists `models` and `items`; `get_item` in src/mcp-tools.js, tests in src/mcp-tools.test.js on fixtures/site-items.js

## Phase 2: User Story 2 - agents write items (P1)

- [X] T003 [US2] `itemValuesFromAgent` in src/mcp-items.js (unknown field, unknown asset, invalid value refusals)
- [X] T004 [US2] `create_item`, `update_item`, `translate_item`, `move_item`, `delete_item` in src/mcp-tools.js; refusals name field and reason in `errorText`
- [X] T005 [US2] Tool and error texts in every locales/*.json; MCP instructions mention items

## Phase 3: Polish

- [X] T006 README module row for src/mcp-items.js; spec 037 "Not in scope" points here
- [X] T007 End to end on the NGO folder site, as a test in src/mcp-tools.test.js: an agent creates a volunteer day with a site photo, translates it, and the volunteer page lists it after a build (SC-001). The console's chat uses the same tool table; a run with a real AI provider needs the person's key
