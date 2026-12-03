'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createPreviewRoutes } = require('./preview-routes');

const KEY = 'a'.repeat(32);
const FILES = { 'index.html': '<html>home</html>', 'magazine/ski/index.html': '<html>ski</html>', 'assets/a.css': 'b{}' };

function routes(previewUrl = 'http://{site}.localhost:8787', { state = { building: false, last: null } } = {}) {
  const created = [];
  const workspace = {
    forSite: (name) => ({
      key: async () => (created.push(name), name === 'senda' ? KEY : 'b'.repeat(32)),
      readPreviewFile: async (rel) => (FILES[rel] === undefined ? null : Buffer.from(FILES[rel])),
    }),
  };
  const t = (key, params = {}) => `${key}${params.code ? `:${params.code}` : ''}`;
  return { created, routes: createPreviewRoutes({ workspace, sites: ['senda', 'loja'], previewUrl, buildStateOf: () => state, t }) };
}

const at = (host, path, { headers = {}, ...extra } = {}) => ({ method: 'GET', path, query: {}, ...extra, headers: { host, ...headers } });

test('preview routes: entering with the key sets a cookie for this address and goes to the page', async () => {
  const { routes: r } = routes();
  const out = await r.handle(at('senda.localhost:8787', '/seedpage/enter', { query: { key: KEY, to: '/magazine/ski/' } }));
  assert.deepStrictEqual([out.status, out.headers.location, out.headers['set-cookie']], [302, '/magazine/ski/', `seedpage_preview=${KEY}; HttpOnly; SameSite=Lax; Path=/`]);
  assert.strictEqual((await r.handle(at('senda.localhost:8787', '/seedpage/enter', { query: { key: KEY, to: '//evil.example/' } }))).headers.location, '/');
  assert.strictEqual((await r.handle(at('senda.localhost:8787', '/seedpage/enter', { query: { key: 'b'.repeat(32) } }))).status, 404);
});

test('preview routes: with the cookie, the site is served from its root, never cached', async () => {
  const { routes: r } = routes();
  const headers = { cookie: `x=1; seedpage_preview=${KEY}` };
  const page = await r.handle(at('senda.localhost:8787', '/magazine/ski/', { headers }));
  assert.deepStrictEqual([page.status, page.headers['content-type'], page.headers['cache-control'], String(page.body)], [200, 'text/html; charset=utf-8', 'no-store', '<html>ski</html>']);
  assert.strictEqual((await r.handle(at('senda.localhost:8787', '/assets/a.css', { headers }))).headers['content-type'], 'text/css; charset=utf-8');
  assert.strictEqual((await r.handle(at('senda.localhost:8787', '/nope/', { headers }))).status, 404);
  assert.strictEqual((await r.handle(at('senda.localhost:8787', '/', { headers: {} }))).status, 404, 'no cookie, no preview');
  assert.strictEqual((await r.handle(at('loja.localhost:8787', '/', { headers }))).status, 404, 'another site key');
});

test('preview routes: SeedPage address and unknown sites are not previews', async () => {
  const { routes: r, created } = routes();
  assert.strictEqual(await r.handle(at('localhost:8787', '/v1/sites')), null);
  assert.strictEqual(await r.handle(at('evil.localhost:8787', '/')), null);
  assert.strictEqual(await r.handle(at('a.b.localhost:8787', '/')), null);
  assert.deepStrictEqual(created, [], 'no workspace for unknown sites');
  const cloud = routes('https://{site}.preview.example.com').routes;
  assert.strictEqual((await cloud.handle(at('senda.preview.example.com', '/', { headers: { cookie: `seedpage_preview=${KEY}` } }))).status, 200);
});

test('entry addresses: the key and where to go, on the preview or the author address', () => {
  const { previewEntryUrl, authorEntryUrl } = require('./service-path');
  assert.strictEqual(previewEntryUrl('http://{site}.localhost:8787', 'senda', KEY, '/magazine/ski/'), `http://senda.localhost:8787/seedpage/enter?key=${KEY}&to=%2Fmagazine%2Fski%2F`);
  assert.strictEqual(authorEntryUrl('http://{site}.localhost:8787', 'senda', KEY), `http://author.senda.localhost:8787/seedpage/enter?key=${KEY}&to=%2F`);
});

test('preview routes: while a build runs, pages show the building screen and assets are still served', async () => {
  const { routes: r } = routes(undefined, { state: { building: true, last: null } });
  const headers = { cookie: `seedpage_preview=${KEY}` };
  const screen = await r.handle(at('senda.localhost:8787', '/magazine/ski/', { headers }));
  assert.deepStrictEqual([screen.status, screen.headers['content-type'], screen.headers['cache-control']], [200, 'text/html; charset=utf-8', 'no-store']);
  assert.match(String(screen.body), /preview\.building/);
  assert.match(String(screen.body), /fetch\('\/seedpage\/status'/);
  assert.match(String(screen.body), /noindex/);
  const missing = await r.handle(at('senda.localhost:8787', '/brand-new/', { headers }));
  assert.match(String(missing.body), /preview\.building/, 'a page not built yet waits too');
  assert.strictEqual(String((await r.handle(at('senda.localhost:8787', '/assets/a.css', { headers }))).body), 'b{}');
});

test('preview routes: the status of the site build, for the building screen', async () => {
  const last = { status: 'failed', error: { code: 'build_failed' } };
  const { routes: r } = routes(undefined, { state: { building: false, last } });
  const status = await r.handle(at('senda.localhost:8787', '/seedpage/status', { headers: { cookie: `seedpage_preview=${KEY}` } }));
  assert.deepStrictEqual([status.status, status.headers['content-type'], JSON.parse(status.body)], [200, 'application/json; charset=utf-8', { building: false, last, message: 'service.error.build_failed' }]);
  assert.strictEqual((await r.handle(at('senda.localhost:8787', '/seedpage/status', { headers: {} }))).status, 404);
});

const authorRoutes = (files = {}) => {
  const workspace = { forSite: () => ({ key: async () => KEY, readPreviewFile: async (rel) => (files[rel] === undefined ? null : Buffer.from(files[rel])) }) };
  const seen = [];
  const author = async (site, req) => (seen.push([site, req.method, req.path, req.body]), req.path.startsWith('/seedpage/') || req.path === '/' ? { status: 200, headers: {}, body: 'author' } : null);
  return { seen, r: createPreviewRoutes({ workspace, sites: ['senda'], previewUrl: 'http://{site}.localhost:8787', author }) };
};
const AUTHOR = 'author.senda.localhost:8787';
const PREVIEW = 'senda.localhost:8787';
const withKey = { cookie: `seedpage_preview=${KEY}` };

test('preview routes: the author interface has its own address, behind the same key, POSTs included', async () => {
  const { r, seen } = authorRoutes();
  const entered = await r.handle(at(AUTHOR, '/seedpage/enter', { query: { key: KEY, to: '/editor.html/en/' } }));
  assert.deepStrictEqual([entered.status, entered.headers.location], [302, '/editor.html/en/']);
  const out = await r.handle({ ...at(AUTHOR, '/seedpage/api/insert', { headers: withKey }), method: 'POST', body: '{}' });
  assert.deepStrictEqual([out.body, out.headers['content-security-policy']], ['author', "frame-ancestors 'self'"]);
  assert.deepStrictEqual(seen[0], ['senda', 'POST', '/seedpage/api/insert', '{}']);
  assert.strictEqual((await r.handle(at(AUTHOR, '/', { headers: {} }))).status, 404, 'no key, no author interface');
  assert.strictEqual(await r.handle(at('author.nope.localhost:8787', '/')), null);
});

test('preview routes: the preview address has no author interface: the site\'s scripts cannot reach it', async () => {
  const { r, seen } = authorRoutes({ 'index.html': '<html>home</html>' });
  assert.strictEqual((await r.handle({ ...at(PREVIEW, '/seedpage/api/insert', { headers: withKey }), method: 'POST', body: '{}' })).status, 404);
  assert.strictEqual((await r.handle({ ...at(PREVIEW, '/x/', { headers: withKey }), method: 'POST' })).status, 404);
  assert.strictEqual(String((await r.handle(at(PREVIEW, '/', { headers: withKey }))).body), '<html>home</html>');
  assert.deepStrictEqual(seen, []);
});

test('preview routes: the author address opens a page on the site\'s preview, let in with its key', async () => {
  const { r, seen } = authorRoutes();
  const out = await r.handle(at(AUTHOR, '/seedpage/preview', { headers: withKey, query: { to: '/en/about/' } }));
  assert.deepStrictEqual([out.status, out.headers.location], [302, `http://senda.localhost:8787/seedpage/enter?key=${KEY}&to=%2Fen%2Fabout%2F`]);
  assert.strictEqual((await r.handle(at(AUTHOR, '/seedpage/preview', { headers: withKey, query: { to: '//evil.example/' } }))).headers.location, `http://senda.localhost:8787/seedpage/enter?key=${KEY}&to=%2F`);
  assert.strictEqual((await r.handle(at(AUTHOR, '/seedpage/preview', { query: { to: '/' } }))).status, 404, 'no key, no way to the preview');
  assert.deepStrictEqual(seen, []);
});

test('preview routes: the author address serves the preview\'s files for its canvas, never a page', async () => {
  const { r } = authorRoutes({ 'styles.css': 'b{}', 'assets/a.svg': '<svg/>', 'magazine/index.html': '<html>m</html>' });
  const css = await r.handle(at(AUTHOR, '/styles.css', { headers: withKey }));
  assert.deepStrictEqual([css.status, String(css.body), css.headers['content-type']], [200, 'b{}', 'text/css; charset=utf-8']);
  assert.match((await r.handle(at(AUTHOR, '/assets/a.svg', { headers: withKey }))).headers['content-security-policy'], /sandbox/, 'an SVG opened alone runs nothing');
  assert.strictEqual((await r.handle(at(AUTHOR, '/magazine/', { headers: withKey }))).status, 404);
  assert.strictEqual((await r.handle({ ...at(AUTHOR, '/styles.css', { headers: withKey }), method: 'POST' })).status, 404);
});

test('preview routes: an editor\'s old address on the preview opens on the author address, unless a page is there', async () => {
  const { r } = authorRoutes({ 'author/index.html': '<html>authors</html>' });
  const old = await r.handle(at(PREVIEW, '/author/editor.html/en/', { headers: withKey, query: { x: '1' } }));
  assert.deepStrictEqual([old.status, old.headers.location], [302, `http://author.senda.localhost:8787/seedpage/enter?key=${KEY}&to=${encodeURIComponent('/editor.html/en/?x=1')}`]);
  assert.strictEqual(new URL((await r.handle(at(PREVIEW, '/.cms/author/', { headers: withKey }))).headers.location).searchParams.get('to'), '/');
  assert.strictEqual(String((await r.handle(at(PREVIEW, '/author/', { headers: withKey }))).body), '<html>authors</html>', 'a page named author is a page');
  assert.strictEqual((await r.handle(at(PREVIEW, '/author/editor.html/en/'))).status, 404, 'no key, no address');
});

test('preview routes: the list of sites has its own address and key; it opens a site\'s author address, and a site goes back to it', async () => {
  const keys = { senda: KEY, '.hub': 'c'.repeat(32) };
  const workspace = { forSite: (name) => ({ key: async () => keys[name] || 'd'.repeat(32), readPreviewFile: async () => null }) };
  const seen = [];
  const hub = async (req) => (seen.push(req.path), req.path === '/' ? { status: 200, headers: {}, body: 'sites' } : null);
  const r = createPreviewRoutes({ workspace, sites: ['senda'], previewUrl: 'http://{site}.localhost:8787', hub });
  const HUB = 'author.localhost:8787';
  const entered = await r.handle(at(HUB, '/seedpage/enter', { query: { key: 'c'.repeat(32), to: '/' } }));
  assert.deepStrictEqual([entered.status, entered.headers['set-cookie'].startsWith(`seedpage_preview=${'c'.repeat(32)}`)], [302, true]);
  assert.strictEqual((await r.handle(at(HUB, '/', { headers: {} }))).status, 404, 'no key, no list');
  const withHub = { cookie: `seedpage_preview=${'c'.repeat(32)}` };
  const list = await r.handle(at(HUB, '/', { headers: withHub }));
  assert.deepStrictEqual([list.body, list.headers['content-security-policy']], ['sites', "frame-ancestors 'self'"]);
  const open = await r.handle(at(HUB, '/seedpage/open', { headers: withHub, query: { site: 'senda' } }));
  assert.deepStrictEqual([open.status, open.headers.location], [302, `http://author.senda.localhost:8787/seedpage/enter?key=${KEY}&to=%2F`]);
  assert.strictEqual((await r.handle(at(HUB, '/seedpage/open', { headers: withHub, query: { site: 'nope' } }))).status, 404);
  assert.strictEqual((await r.handle(at(HUB, '/nothing', { headers: withHub }))).status, 404);
  const back = await r.handle(at('author.senda.localhost:8787', '/seedpage/sites', { headers: withKey }));
  assert.deepStrictEqual([back.status, back.headers.location], [302, `http://author.localhost:8787/seedpage/enter?key=${'c'.repeat(32)}&to=%2F`]);
  const signedOut = await r.handle(at('author.senda.localhost:8787', '/seedpage/sites', { headers: withKey, query: { signed_out: '1' } }));
  assert.strictEqual(signedOut.headers.location, `http://author.localhost:8787/seedpage/enter?key=${'c'.repeat(32)}&to=%2F%3Fsigned_out%3D1`, 'the list then asks to sign in');
  assert.strictEqual(await createPreviewRoutes({ workspace, sites: ['senda'], previewUrl: 'http://{site}.localhost:8787' }).handle(at(HUB, '/')), null, 'no list without one');
});
