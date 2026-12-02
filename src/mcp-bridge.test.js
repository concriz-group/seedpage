'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createBridge } = require('./mcp-bridge');

const texts = { 'mcp.bridge.notRunning': 'not running', 'mcp.bridge.refused': 'turn it on' };
function bridge({ state = { on: true, key: 'K' }, port = 8787, answer } = {}) {
  const out = [];
  const posted = [];
  const b = createBridge({
    access: { state: async () => state, port: async () => port },
    fetch: async (url, init) => (posted.push([url, init.headers.authorization, init.body]), answer(init)),
    write: (line) => out.push(line),
    t: (key) => texts[key] || key,
  });
  return { b, out, posted };
}
const ok = (body) => ({ status: 200, text: async () => body });

test('bridge: a line from the agent is posted with the key to the running SeedPage, its answer written as a line', async () => {
  const { b, out, posted } = bridge({ answer: () => ok('{"jsonrpc":"2.0","id":1,"result":{}}') });
  await b.line('{"jsonrpc":"2.0","id":1,"method":"ping"}');
  assert.deepStrictEqual(posted, [['http://127.0.0.1:8787/seedpage/mcp', 'Bearer K', '{"jsonrpc":"2.0","id":1,"method":"ping"}']]);
  assert.deepStrictEqual(out, ['{"jsonrpc":"2.0","id":1,"result":{}}']);
});

test('bridge: a notification gets no line; blank lines are skipped', async () => {
  const { b, out, posted } = bridge({ answer: () => ({ status: 202, text: async () => '' }) });
  await b.line('{"jsonrpc":"2.0","method":"notifications/initialized"}');
  await b.line('   ');
  assert.deepStrictEqual([out, posted.length], [[], 1]);
});

test('bridge: when SeedPage is not running, or agents are not allowed, the agent is told what to do', async () => {
  const down = bridge({ answer: () => Promise.reject(Object.assign(new Error('fetch failed'), { cause: { code: 'ECONNREFUSED' } })) });
  await down.b.line('{"jsonrpc":"2.0","id":7,"method":"tools/list"}');
  assert.deepStrictEqual(JSON.parse(down.out[0]), { jsonrpc: '2.0', id: 7, error: { code: -32000, message: 'not running' } });
  const never = bridge({ port: null, answer: () => ok('') });
  await never.b.line('{"jsonrpc":"2.0","id":1,"method":"ping"}');
  assert.strictEqual(JSON.parse(never.out[0]).error.message, 'not running');
  const off = bridge({ state: { on: false, key: 'K' }, answer: () => ({ status: 401, text: async () => 'unauthorized' }) });
  await off.b.line('{"jsonrpc":"2.0","id":2,"method":"ping"}');
  assert.strictEqual(JSON.parse(off.out[0]).error.message, 'turn it on');
  const quiet = bridge({ state: { on: false, key: null }, answer: () => ok('') });
  await quiet.b.line('{"jsonrpc":"2.0","method":"notifications/initialized"}');
  assert.deepStrictEqual(quiet.out, [], 'a notification is never answered');
  await quiet.b.line('not json');
  assert.strictEqual(JSON.parse(quiet.out[0]).error.message, 'turn it on');
});
