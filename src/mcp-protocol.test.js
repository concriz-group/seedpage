'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createMcpProtocol, LATEST } = require('./mcp-protocol');

const tools = [
  { name: 'echo', description: 'Says it back', inputSchema: { type: 'object', properties: { text: { type: 'string' } } }, annotations: { readOnlyHint: true }, run: async (args) => ({ said: args.text }) },
  { name: 'refuse', description: 'Refuses', inputSchema: { type: 'object' }, run: async () => { throw Object.assign(new Error('no'), { code: 'exists' }); } },
];
const mcp = () => createMcpProtocol({ tools, instructions: 'Plan first.', errorText: (err) => `refused: ${err.code}` });
const call = (m, method, params, id = 1) => m.handle({ jsonrpc: '2.0', id, method, ...(params ? { params } : {}) });

test('mcp: initialize answers the version asked when it knows it, else its latest, with the instructions', async () => {
  const out = await call(mcp(), 'initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'x' } });
  assert.deepStrictEqual(out, { jsonrpc: '2.0', id: 1, result: { protocolVersion: '2025-03-26', capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'seedpage', version: '1' }, instructions: 'Plan first.' } });
  assert.strictEqual((await call(mcp(), 'initialize', { protocolVersion: '1999-01-01' })).result.protocolVersion, LATEST);
});

test('mcp: tools listed without how they run; a call answers JSON text, a refusal is a tool error', async () => {
  const m = mcp();
  assert.deepStrictEqual((await call(m, 'tools/list')).result.tools.map((t) => [t.name, t.annotations || null]), [['echo', { readOnlyHint: true }], ['refuse', null]]);
  assert.ok(!('run' in (await call(m, 'tools/list')).result.tools[0]));
  assert.deepStrictEqual((await call(m, 'tools/call', { name: 'echo', arguments: { text: 'hi' } })).result, { content: [{ type: 'text', text: JSON.stringify({ said: 'hi' }, null, 2) }] });
  assert.deepStrictEqual((await call(m, 'tools/call', { name: 'refuse', arguments: {} })).result, { content: [{ type: 'text', text: 'refused: exists' }], isError: true });
  assert.strictEqual((await call(m, 'tools/call', { name: 'nothing' })).error.code, -32602);
  assert.deepStrictEqual((await call(m, 'ping')).result, {});
});

test('mcp: notifications get no answer; unknown methods and malformed messages are JSON-RPC errors', async () => {
  const m = mcp();
  assert.strictEqual(await m.handle({ jsonrpc: '2.0', method: 'notifications/initialized' }), null);
  assert.strictEqual((await call(m, 'resources/list')).error.code, -32601);
  assert.deepStrictEqual(await m.handle([]), { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } });
  assert.strictEqual((await m.handle({ id: 1 })).error.code, -32600);
  assert.deepStrictEqual(m.parseError(), { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
});
