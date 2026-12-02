# Implementation Plan: Talk to an AI in the console

**Branch**: `redesign/core-model` | **Date**: 2026-11-19 | **Spec**: [spec.md](spec.md)

## Summary

The console's **AI** page becomes a chat for the lay editor. The local service calls
Anthropic (official SDK, streaming) with the person's own key, kept in the CMS home. The
model reads the site with feature 031's read tools and changes it only by proposing a
plan (`propose_plan`) that the person applies; on Apply the service runs the steps
through the same tool table as MCP, which gains configuration tools. The MCP connection
for outside agents moves to a section of the same page. Decisions in
[research.md](research.md); API in [contracts/chat.md](contracts/chat.md).

## Technical Context

**Language/Version**: Node.js ≥ 20, CommonJS; the console in plain browser JavaScript
**Primary Dependencies**: `@anthropic-ai/sdk` (new, research R1)
**Storage**: `ai.json` and `chats/<site>.json` in the CMS home's workspace (data-model.md)
**Testing**: `node:test`; a scripted provider (same interface as the Anthropic adapter)
over the FakeDrive demo site; the adapter tested with an injected SDK client
**Target Platform**: the local CMS (`npm run cms`) on macOS, Windows, Linux
**Constraints**: key never leaves the service except to the provider; 0 writes before Apply
**Scale/Scope**: one conversation per site; plans of up to ~30 steps

## Constitution Check

| Principle | Check |
|-----------|-------|
| I. SRP, ports and adapters | `ai-settings.js` (file adapter), `ai-provider-anthropic.js` (provider adapter, the SDK injected), `ai-chat.js` (the loop: turns, read tools, plans; pure over an injected provider, tools, store), `ai-routes.js` (HTTP), `chat-store.js` (file adapter); console `author/chat.js` |
| II. One source of truth | the tool table of `mcp-tools.js` serves MCP and chat; plans run through it |
| III. Simplicity | one provider now behind a 3-method port (`stream`, `test`, `models`); no chat history in Drive |
| IV. Test-first | each module test-first; scripted provider for the loop; coverage gate kept |
| V. English code, locales | panel, setup steps, errors and the system prompt in `locales/*.json` |
| VI. Security | key in a 0600 file, shown as last 4, never logged; same Origin rule; the model has no write tool (plans only) |
| VII. Environments | unchanged: the local CMS only; the published site untouched |
| VIII. Drive owns content | changes only through the console's operations |

New dependency justified in research R1. Result: passes.

## Project Structure

```text
src/
├── ai-settings.js             ai.json: provider, model, keys (0600), view without the key
├── ai-provider-anthropic.js   stream a turn (text, tool calls, usage), test a key, models; errors → codes
├── ai-chat.js                 the conversation loop: read tools, propose_plan, apply, report
├── chat-store.js              chats/<site>.json
├── ai-routes.js               /.cms/api/ai, /.cms/api/chat, /.cms/api/chat/plan
├── mcp-tools.js               + get_template, set_site_settings, save_tag, delete_tag,
│                                create_fragment, set_template_container, set_template_layout, move_page
├── author-routes.js / serve.js / local-service.js   wiring
author/
├── chat.js                    the panel: setup, messages, plan with Apply/Cancel, results
├── agents.js                  the MCP section, now under the chat
├── index.html, console.js, api.js, author.css
locales/en.json, pt-BR.json   author.chat.*, ai.*
```
