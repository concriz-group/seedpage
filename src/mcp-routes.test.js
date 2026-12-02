'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createMcpRoutes, MCP_PATH } = require('./mcp-routes');

const KEY = 'k'.repeat(32);
function routes({ on = true } = {}) {
  const seen = [];
  const r = createMcpRoutes({
    access: { allows: async (key) => on && key === KEY },
    protocol: { handle: async (message) => (seen.push(message), message.id === undefined ? null : { jsonrpc: '2.0', id: message.id, result: {} }), parseError: () => ({ jsonrpc: '2.0', id: null, error: { code: -32700 } }) },
  });
  const call = ({ method = 'POST', path = MCP_PATH, host = '127.0.0.1:8787', key = KEY, origin, body = { jsonrpc: '2.0', id: 1, method: 'ping' } } = {}) =>
    r.handle({ method, path, headers: { host, ...(key ? { authorization: `Bearer ${key}` } : {}), ...(origin ? { origin } : {}), 'content-type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  return { call, seen };
}

test('mcp route: a message from this computer with the key is answered as JSON', async () => {
  const { call } = routes();
  const out = await call();
  assert.deepStrictEqual([out.status, out.headers['content-type'], JSON.parse(out.body)], [200, 'application/json', { jsonrpc: '2.0', id: 1, result: {} }]);
  assert.strictEqual((await call({ host: 'localhost:8787' })).status, 200);
  assert.strictEqual((await call({ host: '[::1]:8787' })).status, 200);
});

test('mcp route: a notification is accepted without an answer; bad JSON is a parse error', async () => {
  const { call } = routes();
  const out = await call({ body: { jsonrpc: '2.0', method: 'notifications/initialized' } });
  assert.deepStrictEqual([out.status, out.body], [202, '']);
  assert.deepStrictEqual(JSON.parse((await call({ body: '{nope' })).body).error.code, -32700);
});

test('mcp route: refused without the key, while access is off, from a page in a browser or by another name', async () => {
  assert.strictEqual((await routes().call({ key: null })).status, 401);
  assert.strictEqual((await routes().call({ key: 'x'.repeat(32) })).status, 401);
  assert.strictEqual((await routes({ on: false }).call()).status, 401);
  assert.strictEqual((await routes().call({ origin: 'https://evil.example' })).status, 403);
  assert.strictEqual((await routes().call({ host: 'evil.example:8787' })).status, 403, 'a name pointed at this computer (DNS rebinding)');
  assert.strictEqual((await routes().call({ method: 'GET' })).status, 405);
  assert.strictEqual((await routes().call({ method: 'DELETE' })).status, 405);
  assert.strictEqual(await routes().call({ path: '/other' }), null, 'not its path');
});
