'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createChatStore } = require('./chat-store');

test('chat store: empty at first, kept per site, cleared', async () => {
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-chats-'));
  const store = createChatStore({ dir: at });
  assert.deepStrictEqual(await store.load('senda'), { messages: [], shown: [], plans: {}, usage: { input: 0, output: 0, cost: 0 } });
  await store.save('senda', { messages: [{ role: 'user', content: 'hi' }], shown: [], plans: {}, usage: { input: 1, output: 2, cost: 0 } });
  assert.deepStrictEqual((await store.load('senda')).messages, [{ role: 'user', content: 'hi' }]);
  assert.deepStrictEqual((await store.load('other')).messages, [], 'another site has its own');
  if (process.platform !== 'win32') assert.strictEqual(fs.statSync(path.join(at, 'chats', 'senda.json')).mode & 0o777, 0o600);
  await store.clear('senda');
  assert.deepStrictEqual((await store.load('senda')).messages, []);
  await store.clear('senda');
  await assert.rejects(store.load('../x'), { code: 'unknown_site' }, 'a site name is never a path');
});
