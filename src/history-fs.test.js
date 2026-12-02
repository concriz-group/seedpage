'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');

const { createFsHistory } = require('./history-fs');

test('fs history: appends per site and lists the latest first, without secrets', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'cms-history-'));
  const history = createFsHistory({ dir });
  await history.append({ id: 'b1', site: 'senda', status: 'published', authorization: 'Bearer secret' });
  await history.append({ id: 'b2', site: 'senda', status: 'unchanged' });
  await history.append({ id: 'c1', site: 'loja', status: 'failed' });
  await history.append({ id: 'b3', site: 'senda', status: 'refused', reason: 'forbidden' });

  assert.deepStrictEqual((await history.latest('senda', 2)).map((e) => e.id), ['b3', 'b2']);
  assert.deepStrictEqual((await history.latest('loja', 10)).map((e) => e.id), ['c1']);
  assert.deepStrictEqual(await history.latest('nobody', 10), []);
  assert.doesNotMatch(await fs.readFile(path.join(dir, 'senda.jsonl'), 'utf8'), /secret/);
  await fs.rm(dir, { recursive: true });
});

test('fs history: site names cannot escape the directory', async () => {
  const history = createFsHistory({ dir: '/tmp/never-used' });
  await assert.rejects(history.append({ site: '../etc' }), /invalid site/);
  await assert.rejects(history.latest('../etc', 1), /invalid site/);
});
