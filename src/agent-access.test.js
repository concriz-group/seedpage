'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createAgentAccess } = require('./agent-access');

const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cms-agents-'));
const keys = () => { let n = 0; return () => String((n += 1)).repeat(32).slice(0, 32); };

test('agent access: off until turned on, a key made then, kept when off, replaced by a new one', async () => {
  const at = dir();
  const access = createAgentAccess({ dir: at, randomKey: keys() });
  assert.deepStrictEqual(await access.state(), { on: false, key: null });
  assert.strictEqual(await access.allows('anything'), false);
  assert.deepStrictEqual(await access.turnOn(), { on: true, key: '1'.repeat(32) });
  assert.strictEqual(await access.allows('1'.repeat(32)), true);
  assert.strictEqual(await access.allows('2'.repeat(32)), false);
  assert.strictEqual(await access.allows(undefined), false);
  assert.deepStrictEqual(await access.turnOff(), { on: false, key: '1'.repeat(32) });
  assert.strictEqual(await access.allows('1'.repeat(32)), false, 'refused while off');
  assert.deepStrictEqual(await access.turnOn(), { on: true, key: '1'.repeat(32) }, 'the same key when on again');
  assert.deepStrictEqual(await access.newKey(), { on: true, key: '2'.repeat(32) });
  assert.strictEqual(await access.allows('1'.repeat(32)), false, 'the old key is refused at once');
  assert.deepStrictEqual(await createAgentAccess({ dir: at }).state(), { on: true, key: '2'.repeat(32) }, 'kept in the file');
});

test('agent access: the running service\'s port, for the bridge', async () => {
  const access = createAgentAccess({ dir: dir() });
  assert.strictEqual(await access.port(), null);
  await access.setPort(8787);
  assert.strictEqual(await access.port(), 8787);
});

test('agent access: the default key is 32 hex characters', async () => {
  const { key } = await createAgentAccess({ dir: dir() }).turnOn();
  assert.match(key, /^[0-9a-f]{32}$/);
});
