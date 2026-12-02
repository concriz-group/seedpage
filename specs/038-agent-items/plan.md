# Implementation Plan: Content items for AI agents

**Branch**: `038-agent-items` | **Date**: 2026-11-24 | **Spec**: [spec.md](spec.md)

## Summary

The tool table (`src/mcp-tools.js`), shared by the MCP bridge and the console's chat,
gains item tools over the console's existing operations (`author-routes.js`: `item`,
`items`, `item-*`). A small module `src/mcp-items.js` turns item values between the
console's form and what an agent writes well, reusing `mcp-components.js` for text.

## Technical Context

Node 22, CommonJS, no new dependency. Tests with `node:test` on the events fixture
(`fixtures/site-items.js`) through the real author routes and FakeDrive. Coverage gate 90.

## Constitution Check

- Single responsibility: conversion in `mcp-items.js`, tool table stays a table.
- TDD: tests first in `src/mcp-items.test.js` and `src/mcp-tools.test.js`.
- i18n: `mcp.tool.*` and `mcp.error.*` in every locale.
- Security: agents go through the same operations and refusals as the console.

## Design

- `get_site` adds `models` and `items` (from `siteInfo`).
- `get_item { id }`, `create_item { model, name, folder?, language?, values }`,
  `update_item { id, values }`, `translate_item { id, language }`,
  `move_item { id, folder }`, `delete_item { id }` (destructive).
- `itemForAgent(info, model, assets)` and `itemValuesFromAgent(values, model, assetOf)`
  in `mcp-items.js`.
- `errorText` adds the refused field and reason when the refusal carries them.
