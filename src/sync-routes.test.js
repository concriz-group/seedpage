'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createSyncRoutes } = require('./sync-routes');

const SITE = { name: 'folha', folder: '/x' };
const HOST = { host: 'folha.localhost', origin: 'http://folha.localhost' };

function routes() {
  const calls = [];
  const sync = {
    state: async (site) => (site.folder ? { ahead: calls.length } : null),
    conflicts: () => [{ file: 'a.json', at: ['title'], ours: 'A', theirs: 'B' }],
    now: async () => calls.push('now'),
    resolve: async (site, file, at, side) => calls.push([file, at, side]),
  };
  return { calls, handle: createSyncRoutes({ sync }).handle };
}

test('sync routes: the state, the conflicts, syncing now and keeping a version', async () => {
  const { calls, handle } = routes();
  const get = async (path, site = SITE) => handle(site, { method: 'GET', path, headers: HOST });
  const post = async (path, body, headers = HOST) => handle(SITE, { method: 'POST', path, headers, body });
  assert.strictEqual(await handle(SITE, { method: 'GET', path: '/seedpage/api/other', headers: HOST }), null);
  assert.deepStrictEqual(JSON.parse((await get('/seedpage/api/sync')).body), { state: { ahead: 0 } });
  assert.deepStrictEqual(JSON.parse((await get('/seedpage/api/sync', { name: 'd' })).body), { state: null });
  assert.strictEqual(JSON.parse((await get('/seedpage/api/sync/conflicts')).body).conflicts[0].theirs, 'B');
  assert.deepStrictEqual(JSON.parse((await post('/seedpage/api/sync', '')).body), { state: { ahead: 1 } });
  const kept = await post('/seedpage/api/sync/resolve', JSON.stringify({ file: 'a.json', at: ['title'], side: 'theirs' }));
  assert.strictEqual(kept.status, 200);
  assert.deepStrictEqual(calls, ['now', ['a.json', ['title'], 'theirs']]);
});

test('sync routes: refused when it is not the console, not a Git site, or the ask is wrong', async () => {
  const { handle } = routes();
  const code = async (site, method, path, body, headers = HOST) => {
    const out = await handle(site, { method, path, headers, body });
    return [out.status, JSON.parse(out.body).error.code];
  };
  assert.deepStrictEqual(await code(null, 'GET', '/seedpage/api/sync'), [404, 'unknown_site']);
  assert.deepStrictEqual(await code(SITE, 'PUT', '/seedpage/api/sync'), [405, 'bad_request']);
  assert.deepStrictEqual(await code(SITE, 'POST', '/seedpage/api/sync', '', { host: 'folha.localhost', origin: 'http://evil' }), [403, 'forbidden']);
  assert.deepStrictEqual(await code({ name: 'd' }, 'POST', '/seedpage/api/sync', ''), [409, 'not_git']);
  assert.deepStrictEqual(await code(SITE, 'POST', '/seedpage/api/sync/resolve', '{'), [400, 'bad_request']);
  assert.deepStrictEqual(await code(SITE, 'POST', '/seedpage/api/sync/resolve', JSON.stringify({ file: 'a', at: [], side: 'mine' })), [400, 'bad_request']);
  assert.deepStrictEqual(await code(SITE, 'POST', '/seedpage/api/sync/other', '{}'), [400, 'bad_request']);
});
