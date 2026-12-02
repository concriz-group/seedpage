# Data model: Talk to an AI in the console

## AI settings (`<SeedPage home>/workspace/ai.json`, mode 0600)

| Field | Type | Rule |
|-------|------|------|
| provider | `'anthropic'` | the provider the chat uses; only `anthropic` now |
| model | string | one of the provider's offered models; default `claude-opus-5-5` |
| keys | `{ [provider]: { key, tested } }` | `key` as pasted (trimmed); `tested` ISO time of the last passing Test, or null |

The API shows a key only as `{ provider, last4, tested }`. Removing a key deletes its
entry. A missing file means no key.

## Conversation (`<SeedPage home>/workspace/chats/<site>.json`, mode 0600)

| Field | Type | Rule |
|-------|------|------|
| messages | provider messages | the turns as sent to and received from the provider (append-only) |
| shown | `[{ role: 'person' \| 'ai' \| 'plan' \| 'report', ... }]` | what the panel shows, rebuilt on reload |
| plans | `{ [id]: Plan }` | plans proposed in this conversation |
| usage | `{ input, output, cost }` | token totals and the rough cost in USD |

**New conversation** deletes the file.

## Plan

| Field | Type | Rule |
|-------|------|------|
| id | string | the `tool_use` id of `propose_plan` |
| summary | string | the AI's one-line summary |
| steps | `[{ tool, args, says }]` | `tool` a write tool name; `args` valid for its schema; `says` plain language |
| state | `'proposed' \| 'applied' \| 'cancelled'` | proposed → applied or cancelled, once |
| results | `[{ ok, error? , pages? }]` | one per step after Apply, in order |

A plan that is not the latest proposed one cannot be applied (the site may have moved
on); a new message from the person cancels a waiting plan.
