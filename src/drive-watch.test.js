'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createDriveWatch } = require('./drive-watch');
const { createFakeDrive } = require('./drive-client');

function timers() {
  const intervals = new Map();
  const timeouts = new Map();
  let n = 0;
  return {
    every: (fn, ms) => (intervals.set((n += 1), { fn, ms }), n),
    stop: (id) => intervals.delete(id),
    after: (fn, ms) => (timeouts.set((n += 1), { fn, ms }), n),
    cancel: (id) => timeouts.delete(id),
    tick: async () => {
      for (const { fn } of [...intervals.values()]) await fn();
    },
    fire: async () => {
      const due = [...timeouts.entries()];
      timeouts.clear();
      for (const [, { fn }] of due) await fn();
    },
    intervals,
    timeouts,
  };
}

const SENDA = { site: { name: 'senda' }, siteMap: { byId: { DOC1: {} }, folderIds: ['ROOT', 'PAGES'] } };
const LOJA = { site: { name: 'loja' }, siteMap: { byId: { DOC9: {} }, folderIds: ['ROOT2'] } };

async function setup() {
  const changes = [];
  const t = timers();
  const changed = [];
  const watch = createDriveWatch({
    drive: createFakeDrive({ changes }),
    sitesOf: async () => [SENDA, LOJA],
    onChange: async (site) => changed.push(site.name),
    intervalMs: 10000,
    settleMs: 3000,
    ...t,
  });
  await watch.start();
  return { changes, t, changed, watch };
}

test('drive watch: a change to a site file or folder rebuilds that site once, after it settles', async () => {
  const { changes, t, changed } = await setup();
  assert.deepStrictEqual([...t.intervals.values()].map((i) => i.ms), [10000]);
  changes.push({ fileId: 'DOC1', parents: [] }, { fileId: 'NEW', parents: ['PAGES'] });
  await t.tick();
  assert.deepStrictEqual([...t.timeouts.values()].map((x) => x.ms), [3000], 'one settle timer for senda');
  changes.push({ fileId: 'DOC1', parents: [] });
  await t.tick();
  assert.strictEqual(t.timeouts.size, 1, 'a burst restarts the same timer');
  await t.fire();
  assert.deepStrictEqual(changed, ['senda']);
});

test('drive watch: changes outside every site, or none, build nothing; each site is told apart', async () => {
  const { changes, t, changed } = await setup();
  await t.tick();
  changes.push({ fileId: 'ELSEWHERE', parents: ['OTHER'] });
  await t.tick();
  assert.strictEqual(t.timeouts.size, 0);
  changes.push({ fileId: 'DOC9', parents: [] }, { fileId: 'DOC1', parents: [] });
  await t.tick();
  await t.fire();
  assert.deepStrictEqual(changed.sort(), ['loja', 'senda']);
});

test('drive watch: a failed check keeps the cursor and tries again; stop clears the timers', async () => {
  const errors = [];
  const t = timers();
  let fail = true;
  const drive = createFakeDrive({ changes: [{ fileId: 'DOC1', parents: [] }] });
  const flaky = { ...drive, startChangeToken: async () => '0', listChanges: async (token) => {
    if (fail) throw new Error('drive down');
    return drive.listChanges(token);
  } };
  const changed = [];
  const watch = createDriveWatch({ drive: flaky, sitesOf: async () => [SENDA], onChange: async (s) => changed.push(s.name), onError: (err) => errors.push(err.message), ...t });
  await watch.start();
  await t.tick();
  fail = false;
  await t.tick();
  await t.fire();
  assert.deepStrictEqual([errors, changed], [['drive down'], ['senda']]);
  watch.stop();
  assert.deepStrictEqual([t.intervals.size, t.timeouts.size], [0, 0]);
});
