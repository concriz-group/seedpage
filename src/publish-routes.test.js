'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createPublishRoutes } = require('./publish-routes');

const HOST = 'senda.localhost:8787';
const SAME = { host: HOST, origin: `http://${HOST}` };
const SITE = { name: 'senda', root: 'ROOT', url: 'https://ana.github.io/senda/' };

function setup(publish) {
  const routes = createPublishRoutes({ publish });
  const call = async (method, site = SITE, headers = SAME, path = '/seedpage/api/publish') => {
    const out = await routes.handle(site, { method, path, headers, body: '' });
    return out && typeof out.body === 'string' ? { ...out, body: JSON.parse(out.body) } : out;
  };
  const lines = async (out) => {
    const written = [];
    await out.stream((line) => written.push(line));
    return written.map((line) => JSON.parse(line));
  };
  return { call, lines };
}

test('publish: the live address, or none yet', async () => {
  const { call } = setup(async () => ({}));
  assert.deepStrictEqual((await call('GET')).body, { url: 'https://ana.github.io/senda/' });
  assert.deepStrictEqual((await call('GET', { name: 'new', root: 'R2' })).body, { url: null });
});

test('publish: the steps as they happen, then the live address', async () => {
  const seen = [];
  const { call, lines } = setup(async (site, say) => {
    seen.push(site.root);
    say('githubCode', { code: 'ABCD-1234', url: 'https://github.com/login/device' });
    say('building');
    say('uploading', { count: 12 });
    return { url: 'https://ana.github.io/senda/' };
  });
  const out = await call('POST');
  assert.strictEqual(out.headers['content-type'], 'application/x-ndjson; charset=utf-8');
  assert.deepStrictEqual(await lines(out), [
    { type: 'step', code: 'githubCode', params: { code: 'ABCD-1234', url: 'https://github.com/login/device' } },
    { type: 'step', code: 'building', params: {} },
    { type: 'step', code: 'uploading', params: { count: 12 } },
    { type: 'done', url: 'https://ana.github.io/senda/' },
  ]);
  assert.deepStrictEqual(seen, ['ROOT']);
});

test('publish: a failure says its code; one publish at a time per site', async () => {
  let release;
  const { call, lines } = setup(async (site) => {
    if (site.root === 'BAD') throw Object.assign(new Error('pages'), { code: 'pages_failed' });
    if (site.root === 'OUT') throw Object.assign(new Error('GitHub 401'), { status: 401 });
    if (site.root === 'GH') throw Object.assign(new Error('GitHub 422'), { status: 422 });
    await new Promise((resolve) => { release = resolve; });
    return { url: 'u' };
  });
  assert.deepStrictEqual(await lines(await call('POST', { name: 'bad', root: 'BAD' })), [{ type: 'error', code: 'pages_failed' }, { type: 'done' }]);
  assert.deepStrictEqual((await lines(await call('POST', { name: 'out', root: 'OUT' })))[0], { type: 'error', code: 'github_signed_out' });
  assert.deepStrictEqual((await lines(await call('POST', { name: 'gh', root: 'GH' })))[0], { type: 'error', code: 'github_failed' });
  const first = (await call('POST')).stream(() => {});
  assert.deepStrictEqual([(await call('POST')).status, (await call('POST')).body], [409, { error: { code: 'busy' } }]);
  release();
  await first;
  const again = (await call('POST')).stream(() => {});
  release();
  await again;
});

test('publish: only the console\'s own page publishes; other paths and methods are not these routes', async () => {
  const { call } = setup(async () => ({ url: 'u' }));
  assert.strictEqual((await call('POST', SITE, { host: HOST, origin: 'http://evil.example' })).status, 403);
  assert.strictEqual((await call('POST', SITE, { host: HOST })).status, 403);
  assert.strictEqual((await call('DELETE')).status, 405);
  assert.strictEqual(await call('GET', SITE, SAME, '/seedpage/api/site'), null);
  assert.strictEqual((await call('GET', null)).status, 404);
});

test('publish: on a host, where it is published, and the reason a publish stopped', async () => {
  const asked = [];
  const routes = createPublishRoutes({
    publish: async (site, say, options) => {
      asked.push(options);
      if (site.root === 'BIG') throw Object.assign(new Error('big'), { code: 'cloudflare_file_too_big', details: { path: '/v.mp4', max: '25 MiB' } });
      return { url: 'https://senda.pages.dev/', host: 'cloudflare-pages', left: 'https://ana.github.io/senda/' };
    },
    stateOf: (site) => ({ url: site.url, host: 'github-pages', hosts: ['github-pages', 'cloudflare-pages'], cloudflare: { connected: false } }),
  });
  const handle = (method, body, site = SITE, path = '/seedpage/api/publish') => routes.handle(site, { method, path, headers: SAME, body });
  const lines = async (out) => {
    const written = [];
    await out.stream((line) => written.push(JSON.parse(line)));
    return written;
  };
  assert.deepStrictEqual(JSON.parse((await handle('GET', '')).body), { url: SITE.url, host: 'github-pages', hosts: ['github-pages', 'cloudflare-pages'], cloudflare: { connected: false } });
  assert.deepStrictEqual(await lines(await handle('POST', JSON.stringify({ host: 'cloudflare-pages' }))), [{ type: 'done', url: 'https://senda.pages.dev/', host: 'cloudflare-pages', left: 'https://ana.github.io/senda/' }]);
  assert.deepStrictEqual(asked, [{ host: 'cloudflare-pages' }]);
  assert.deepStrictEqual((await lines(await handle('POST', '', { name: 'big', root: 'BIG' })))[0], { type: 'error', code: 'cloudflare_file_too_big', params: { path: '/v.mp4', max: '25 MiB' } });
  assert.strictEqual((await handle('POST', '{nope')).status, 400);
  assert.strictEqual((await handle('POST', JSON.stringify({ token: 't' }), SITE, '/seedpage/api/cloudflare')).status, 404, 'no Cloudflare where it is not offered');
});

test('publish: the Cloudflare token pasted or forgotten from the console', async () => {
  const cloudflare = {
    connect: async (token, account) => {
      if (token !== 'good') throw Object.assign(new Error('no'), { code: 'cloudflare_permission' });
      return { account: { id: account || 'a1' } };
    },
    forget: () => ({ connected: false }),
  };
  const routes = createPublishRoutes({ publish: async () => ({}), cloudflare });
  const handle = async (path, body, headers = SAME) => {
    const out = await routes.handle(SITE, { method: 'POST', path, headers, body: JSON.stringify(body) });
    return { status: out.status, body: JSON.parse(out.body) };
  };
  assert.deepStrictEqual(await handle('/seedpage/api/cloudflare', { token: 'good' }), { status: 200, body: { account: { id: 'a1' } } });
  assert.deepStrictEqual(await handle('/seedpage/api/cloudflare', { token: 'weak' }), { status: 400, body: { error: { code: 'cloudflare_permission' } } });
  assert.deepStrictEqual(await handle('/seedpage/api/cloudflare/forget', {}), { status: 200, body: { connected: false } });
  assert.strictEqual((await handle('/seedpage/api/cloudflare', { token: 'good' }, { host: HOST, origin: 'http://evil.example' })).status, 403);
});

test('publish: a failure with no known cause is written to the log, to find it later', async () => {
  const logged = [];
  const routes = createPublishRoutes({ publish: async (site) => { throw site.root === 'ODD' ? new Error('socket hang up') : Object.assign(new Error('pages'), { code: 'pages_failed' }); }, log: (err) => logged.push(err.message) });
  const run = async (root) => (await routes.handle({ ...SITE, root }, { method: 'POST', path: '/seedpage/api/publish', headers: SAME, body: '' })).stream(() => {});
  await run('ODD');
  await run('BAD');
  assert.deepStrictEqual(logged, ['socket hang up']);
});
