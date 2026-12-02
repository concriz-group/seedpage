'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createWizardRoutes, createJobs } = require('./wizard-routes');
const { createBuildStore, WizardError } = require('./wizard-actions');

const KEY = 'k'.repeat(32);
const HOST = '127.0.0.1:4100';
const settle = () => new Promise((resolve) => setImmediate(resolve));

function routes(overrides = {}) {
  const store = createBuildStore();
  const built = store.put([{ path: '/index.html', content: '<h1>Site</h1>' }, { path: '/menu/index.html', content: 'menu' }, { path: '/a.css', content: 'b{}' }]);
  const actions = {
    state: () => ({ account: null }),
    cloudflareState: () => ({ connected: false }),
    preview: async (req) => {
      if (req.starter !== 'mini') throw new WizardError('unknown_starter');
      return built;
    },
    login: async (say) => (say('signIn'), 'ana@example.com'),
    create: async (req, say) => (say('creating', { starter: 'Mini' }), { name: req.name, build: built }),
    open: async () => {
      throw new Error('Drive said no');
    },
    online: async (root, say) => (say('uploading', { count: 3 }), { root, url: 'https://ana.github.io/x/' }),
    store,
    ...overrides,
  };
  const r = createWizardRoutes({ actions, key: KEY, port: 4100, page: { '/index.html': { type: 'text/html', body: '<p>wizard</p>' }, '/wizard.js': { type: 'text/javascript', body: 'x' } }, texts: { 'wizard.title': 'Your site' } });
  const call = (method, path, { host = HOST, key = KEY, body } = {}) => r.handle({ method, host, path, headers: key ? { 'x-wizard-key': key } : {}, body: body && JSON.stringify(body) });
  const json = async (...args) => {
    const out = await call(...args);
    return { status: out.status, body: JSON.parse(out.body) };
  };
  return { call, json, built };
}

test('a starter\'s picture: served without the key, cached; any other name is not found', async () => {
  const { call } = routes({ thumb: (name, tag) => (name === 'mini' && tag === 'pt-br' ? Buffer.from('webp') : null) });
  const out = await call('GET', '/thumbs/mini/pt-br.webp', { key: null });
  assert.deepStrictEqual([out.status, out.headers['content-type'], String(out.body)], [200, 'image/webp', 'webp']);
  assert.match(out.headers['cache-control'], /max-age/);
  assert.strictEqual((await call('GET', '/thumbs/mini/en.webp')).status, 404);
  assert.strictEqual((await call('GET', '/thumbs/../x.webp')).status, 404);
});

test('the page: on 127.0.0.1 only, with a strict CSP; other hosts are refused', async () => {
  const { call } = routes();
  const home = await call('GET', '/');
  assert.deepStrictEqual([home.status, home.body], [200, '<p>wizard</p>']);
  assert.match(home.headers['content-security-policy'], /default-src 'self'.*frame-src http:\/\/\*\.localhost:4100/);
  assert.strictEqual((await call('GET', '/wizard.js')).status, 200);
  assert.strictEqual((await call('GET', '/nope')).status, 404);
  assert.strictEqual((await call('POST', '/')).status, 404);
  assert.strictEqual((await call('GET', '/', { host: 'evil.example:4100' })).status, 421);
  assert.strictEqual((await call('GET', '/', { host: 'localhost:4100' })).status, 421);
});

test('the API needs the session key', async () => {
  const { json } = routes();
  assert.strictEqual((await json('GET', '/api/state', { key: null })).status, 403);
  assert.strictEqual((await json('GET', '/api/state', { key: 'x' })).status, 403);
  assert.deepStrictEqual(await json('GET', '/api/state'), { status: 200, body: { account: null, cloudflare: { connected: false }, texts: { 'wizard.title': 'Your site' } } });
  assert.strictEqual((await json('GET', '/api/other')).status, 404);
  assert.strictEqual((await json('POST', '/api/other')).status, 404);
  assert.strictEqual((await routes().call('POST', '/api/preview', { body: undefined })).status, 400);
  const bad = await routes().call('POST', '/api/jobs');
  assert.strictEqual(bad.status, 404, 'a job of no known type');
});

test('preview: a build served on its own origin, site at the root', async () => {
  const { json, call, built } = routes();
  assert.deepStrictEqual(await json('POST', '/api/preview', { body: { starter: 'mini' } }), { status: 200, body: { url: `http://b-${built}.localhost:4100/` } });
  assert.deepStrictEqual((await json('POST', '/api/preview', { body: { starter: 'x' } })).body.error, 'unknown_starter');
  const host = `b-${built}.localhost:4100`;
  assert.strictEqual((await call('GET', '/', { host, key: null })).body, '<h1>Site</h1>');
  assert.strictEqual((await call('GET', '/menu', { host })).body, 'menu');
  assert.strictEqual((await call('GET', '/a.css', { host })).headers['content-type'], 'text/css; charset=utf-8');
  assert.strictEqual((await call('GET', '/none.css', { host })).status, 404);
  assert.strictEqual((await call('GET', '/%E0%A4%A', { host })).status, 404);
  assert.strictEqual((await call('GET', '/', { host: 'b-ffff.localhost:4100' })).status, 404);
  const failing = routes({ preview: async () => { throw new Error('sharp broke'); } });
  assert.deepStrictEqual((await failing.json('POST', '/api/preview', { body: {} })).body, { error: 'failed', message: 'sharp broke' });
});

test('jobs: steps as they happen, the result with its address, failures with a code', async () => {
  const { json, built } = routes();
  const { status, body } = await json('POST', '/api/jobs', { body: { type: 'create', name: 'Bistro' } });
  assert.strictEqual(status, 202);
  await settle();
  assert.deepStrictEqual((await json('GET', `/api/jobs/${body.id}`)).body, {
    status: 'done',
    steps: [{ code: 'creating', params: { starter: 'Mini' } }],
    result: { name: 'Bistro', build: built, url: `http://b-${built}.localhost:4100/` },
    error: null,
  });
  const login = (await json('POST', '/api/jobs', { body: { type: 'login' } })).body.id;
  await settle();
  assert.deepStrictEqual((await json('GET', `/api/jobs/${login}`)).body.result, { email: 'ana@example.com' });
  const open = (await json('POST', '/api/jobs', { body: { type: 'open', root: 'R' } })).body.id;
  await settle();
  assert.deepStrictEqual((await json('GET', `/api/jobs/${open}`)).body.error, { code: 'failed', message: 'Drive said no' });
  assert.strictEqual((await json('GET', '/api/jobs/nope')).status, 404);
  const online = (await json('POST', '/api/jobs', { body: { type: 'online', root: 'R' } })).body.id;
  await settle();
  assert.deepStrictEqual((await json('GET', `/api/jobs/${online}`)).body, { status: 'done', steps: [{ code: 'uploading', params: { count: 3 } }], result: { root: 'R', url: 'https://ana.github.io/x/' }, error: null });
});

test('createJobs: known error codes pass, others are "failed"', async () => {
  const jobs = createJobs();
  const id = jobs.start(async () => {
    throw new WizardError('pages_failed', { root: 'R' });
  });
  await settle();
  assert.deepStrictEqual(jobs.get(id).error, { root: 'R', code: 'pages_failed', message: 'pages_failed' });
  const opened = jobs.start(async () => 'ok');
  await settle();
  assert.strictEqual(jobs.get(opened).result, 'ok');
});

test('online on a host, and the Cloudflare token pasted, shown as a state and forgotten', async () => {
  const asked = [];
  const kept = { connected: false };
  const { json } = routes({
    state: () => ({ account: null, hosts: ['github-pages', 'cloudflare-pages'] }),
    online: async (root, say, options) => (asked.push(options), { root, host: options.host }),
    cloudflareState: () => kept,
    cloudflareConnect: async (token, account) => {
      if (token !== 'good') throw Object.assign(new Error('no'), { code: 'cloudflare_token_invalid' });
      return { account: { id: account || 'a1', name: 'A' } };
    },
    cloudflareForget: () => ({ connected: false }),
  });
  const id = (await json('POST', '/api/jobs', { body: { type: 'online', root: 'R', host: 'cloudflare-pages' } })).body.id;
  await settle();
  assert.deepStrictEqual([asked, (await json('GET', `/api/jobs/${id}`)).body.result], [[{ host: 'cloudflare-pages' }], { root: 'R', host: 'cloudflare-pages' }]);
  await json('POST', '/api/jobs', { body: { type: 'online', root: 'R' } });
  assert.deepStrictEqual(asked[1], { host: null });
  assert.deepStrictEqual((await json('GET', '/api/state')).body.cloudflare, { connected: false });
  assert.deepStrictEqual(await json('POST', '/api/cloudflare', { body: { token: 'good', account: 'a2' } }), { status: 200, body: { account: { id: 'a2', name: 'A' } } });
  assert.deepStrictEqual(await json('POST', '/api/cloudflare', { body: { token: 'bad' } }), { status: 400, body: { error: 'cloudflare_token_invalid' } });
  assert.deepStrictEqual(await json('POST', '/api/cloudflare/forget', { body: {} }), { status: 200, body: { connected: false } });
});
