'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { createBuildService } = require('./build-service');

const SITES = [
  { name: 'senda', root: 'R1', targets: { live: { url: 'https://l' } } },
  { name: 'local', root: 'R2', local: true, targets: {} },
];

function harness() {
  const entries = [];
  const enqueued = [];
  const ends = new Map();
  const service = createBuildService({
    sites: SITES,
    queue: {
      enqueue: (key, request) => {
        enqueued.push({ key, request });
        return { id: `b${enqueued.length}`, joined: false };
      },
      get: (id) => ({ id, status: 'queued' }),
      wait: (id) => new Promise((resolve) => ends.set(id, resolve)),
    },
    history: { append: async (e) => entries.push(e) },
    clock: (() => {
      let t = Date.parse('2026-10-10T10:00:00Z');
      return () => new Date((t += 1000));
    })(),
  });
  const flush = () => new Promise((r) => setImmediate(r));
  return { service, entries, enqueued, end: (id, result) => ends.get(id)({ id, result }), flush };
}

test('requestAsSystem: a preview build asked by SeedPage is queued, and recorded when it ends', async () => {
  const h = harness();
  assert.deepStrictEqual(await h.service.requestAsSystem({ site: 'senda', target: 'preview', trigger: 'drive' }), { id: 'b1', status: 'queued', joined: false });
  assert.deepStrictEqual([h.enqueued[0].key, h.enqueued[0].request.requester], ['senda/preview', { email: null, kind: 'system', trigger: 'drive' }]);
  h.end('b1', { status: 'done', pages: 3, warnings: [] });
  await h.flush();
  assert.deepStrictEqual(h.entries.map((e) => [e.site, e.target, e.id, e.status, e.pages, e.durationMs]), [['senda', 'preview', 'b1', 'done', 3, 1000]]);
  await h.service.requestAsSystem({ site: 'local', target: 'preview', trigger: 'start' });
  assert.strictEqual(h.enqueued[1].key, 'local/preview');
});

test('requestAsSystem: an unknown site, or a target the site has not, is refused', async () => {
  const h = harness();
  await assert.rejects(h.service.requestAsSystem({ site: 'nope', target: 'preview', trigger: 'drive' }), { code: 'unknown_site' });
  await assert.rejects(h.service.requestAsSystem({ site: 'local', target: 'live', trigger: 'drive' }), { code: 'unknown_site' });
  assert.strictEqual(h.enqueued.length, 0);
});
